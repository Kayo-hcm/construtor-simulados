# Construtor de Simulados — versão 2

**dotLAB Brazil · parceria com o ProEpi**

Monta simulados de mesa (TTX) de emergências em saúde pública em seis escolhas — **país → localidade → situação → ambiente → território → formato** —, revê o conteúdo com uma revisão automática e publica uma **sala própria** para cada simulado: os participantes entram pelo celular com um crachá, a mesa é projetada e a equipa de gestão conduz, regista e avalia.

O manual completo (todas as ações e possibilidades) está em <http://localhost:3000/manual> e em PDF nos três idiomas (`vercel-estatico/manual/manual-pt-BR.pdf`, `manual-pt.pdf`, `manual-en.pdf`), no papel timbrado dos documentos. Este arquivo é o resumo técnico.

---

## 1. Como abrir (no computador)

1. Instale o **Node.js** (versão LTS, 18 ou mais nova): <https://nodejs.org>. Só é preciso uma vez.
2. Dê **duplo clique em `iniciar.bat`**. Abre uma janela preta (o servidor) e o navegador no construtor, em <http://localhost:3000/construtor>. A página inicial (apresentação, vídeo e manual) fica em <http://localhost:3000/>.
3. Para parar, feche a janela preta (ou `Ctrl + C`).

No computador não é preciso `npm install`: a única dependência (`pg`) só é usada na versão online, e a Vercel instala-a sozinha.

> Na primeira vez, o Windows pode perguntar se o Node.js pode comunicar em redes. Escolha **redes privadas** e permita — é isso que deixa os celulares entrarem na sala pela rede Wi-Fi.

Pelo terminal, o mesmo: `node servidor.js` (ou `npm start`).

## 2. O que há de novo na versão 2

| Novidade | Onde |
|---|---|
| **Brasil** com Estado e município (5.571 municípios, população do Censo 2022, código IBGE); localidade nos outros 8 países da CPLP | Assistente, passo 2 |
| **15 situações** em 6 famílias: arboviroses, febre amarela, COVID-19, sarampo, Mpox, Ébola, cólera, leptospirose, esquistossomose, DTA, Chagas oral, influenza aviária, leishmaniose visceral, raiva humana e o modelo em branco | Assistente, passo 3 |
| **11 modelos gerais** (rascunhos, com marcadores) além dos 5 da ToT | `modelos/geral-*.json` |
| Ambiente novo: **Comunidade ribeirinha** (porto, palafitas, ponto de açaí, posto de saúde) | Assistente, passo 4 |
| **Território**: abrangência, população, zona e 5 condições (água, esgoto, energia, sinal, acesso). Mudam o desenho e acrescentam conteúdo por **21 regras** | Assistente, passo 5; editor «Território e formato» |
| **Formato em dias**: N dias virtuais (5–60) em pelo menos M dias reais (1–30); cada grupo no seu ritmo; abrir, pausar, liberar dias (a todos ou a um grupo), devolver um dia | Assistente, passo 6; mesa; painel da equipa |
| **Curva do surto e boletim diário** proporcionais à população; marcadores `{casos}`, `{incidencia}`, `{dia}`… | Editor, celular, mesa |
| Relatório com avaliação **por grupo**, calendário dos grupos e tarefas do dia; Excel com 24 abas | Documentos |
| **Idiomas**: PT-BR (padrão), PT (Portugal e África) e EN em todas as telas, documentos, mensagens e no manual; seletor 🌐 no topo e no rodapé; idioma de cada simulado no assistente e no editor | `publico/js/i18n*.js`, `lib/idioma.js` |
| **Celular**: painel, mesa, editor, crachá e documentos ajustados a telas de 360 px | `publico/css/*.css` |
| **Página inicial** com a ideia do MVP, o vídeo institucional (legendado) e o manual em PDF; o construtor passou para `/construtor` | `publico/inicio.html`, `vercel-estatico/midia/`, `vercel-estatico/manual/` |

## 3. O fluxo

| Passo | Onde | O que acontece |
|---|---|---|
| Criar | **+ Novo simulado** | Assistente em 6 passos, com o desenho da cena a mudar a cada escolha. |
| Rever | Editor | Sete secções: identificação, território e formato, nota conceitual, cenário inicial, cenários, equipa e grupos, avaliação e tempos. O painel da direita mostra **erros** (impedem a publicação), **avisos** e **dicas**, e leva ao campo certo. Grava sozinho. |
| Publicar | **Publicar** | Gera o **código da sala** (5 letras), a **chave da equipa**, os endereços e o QR code. |
| Aplicar ao vivo | Mesa projetada | Lobby → abertura → cenário inicial → por cenário (situação com injects → perguntas → respostas esperadas) → hotwash → encerramento. Teclas: `→`/espaço avança, `←` volta, `I` inject, `T` tempo, `F` ecrã inteiro. |
| Aplicar em dias | Mesa + painel | A corrida dos grupos; cada grupo conclui um dia de cada vez (cenário, tarefa do dia ou hotwash) até ao limite do dia real; o controlador abre, pausa, acelera ou devolve. |
| Participar | Celular | Código + nome + instituição + grupo + função no SGI → **crachá com avatar** → a sala. |
| Conduzir | Painel da equipa | Condução (ao vivo) ou Calendário (em dias), Relatoria, Avaliação, Participantes, Relatório e documentos. |

**Suspender:** a mesa e o painel têm um botão que cobre todos os ecrãs com «Exercício suspenso» (palavra-código para emergência real).

## 4. Os endereços

| Para quê | Endereço |
|---|---|
| Página inicial (apresentação, vídeo, manual) | `http://localhost:3000/` |
| Construtor (só neste computador) | `http://localhost:3000/construtor` |
| Sala, por subdomínio | `http://simulado1.localhost:3000/` |
| Sala, por caminho | `http://localhost:3000/s/simulado1/` |
| Sala, nos celulares (mesma rede Wi-Fi) | `http://<IP deste computador>:3000/s/simulado1/` — é para onde aponta o QR |
| Mesa | `…/mesa#k=CHAVE` |
| Equipa de gestão | `…/equipe#k=CHAVE` |
| Documentos | `…/imprimir/nota` · `guia` · `participante` · `ficha` · `relatorio` |
| Excel | `…/excel` |
| Manual (página, 3 idiomas) | `http://localhost:3000/manual?lang=pt-BR` (ou `pt`, `en`) |
| Manual em PDF | `http://localhost:3000/manual/manual-pt-BR.pdf` (ou `manual-pt.pdf`, `manual-en.pdf`) |
| Vídeo da página inicial | `vercel-estatico/midia/apresentacao.mp4` (PT-BR), `apresentacao-pt.mp4` (Portugal e África) e `apresentacao-en.mp4` (inglês), cada um exportado do seu vídeo, com as legendas gravadas na imagem. A página mostra o do idioma escolhido; se o de PT ou EN faltar, mostra o de PT-BR com a legenda do idioma no alto da tela |

A **chave da equipa** abre as respostas esperadas. Não a projete nem a envie aos participantes. O construtor recusa qualquer pedido que não venha deste computador (online, pede a senha `CHAVE_CONSTRUTOR`).

## 5. Onde ficam os dados

```
dados/
  catalogo.xlsx                 a lista de simulados
  simulados/simulado1.xlsx      o "banco" de cada simulado (24 abas)
  .copias/simulado1.json        cópia de segurança gravada junto com a planilha
  aplicacoes-anteriores/        uma planilha por cada «Nova aplicação»
```

Abas de conteúdo: Sobre, Simulado, Objetivos, Regras, Cenários, Injects, Perguntas, Ações esperadas, Lista de verificação, Papéis na aplicação, Funções no SGI, Grupos, Definições, Território, Notas e tarefas. Abas da aplicação: Estado da sala, Calendário, Participantes, Contribuições, Decisões, Avaliação, Lacunas, Plano de melhoria, Eventos.

- **Não abra o `.xlsx` original no Excel com o servidor a funcionar.** O Windows trava o arquivo e o servidor deixa de conseguir gravar (os dados ficam na cópia de segurança e o painel avisa). Use o botão **Baixar Excel**, que entrega uma cópia sem a chave da equipa nem os códigos dos participantes.
- **Nova aplicação** guarda a aplicação atual em `aplicacoes-anteriores/` e limpa a sala. O conteúdo do simulado não muda.
- Para guardar os dados noutra pasta: `set DADOS=C:\simulados-dados` antes de `node servidor.js`.

## 6. Os modelos

| Origem | Modelos |
|---|---|
| ToT (revistos por pares) | Angola — Ébola · Cabo Verde — dengue · Guiné-Bissau — Mpox · Moçambique — inundações e cólera · São Tomé e Príncipe — influenza aviária |
| Gerais (rascunhos, base Brasil, com marcadores) | arboviroses · febre amarela · COVID-19 · sarampo · Mpox · leptospirose · esquistossomose · DTA · Chagas oral · leishmaniose visceral · raiva humana |
| Estrutura | modelo em branco (estrutura ProEpi) |

Qual vira a base: o modelo da ToT do próprio país → o modelo geral da situação (nomes do lugar e das instituições trocados pelos marcadores) → uma adaptação do modelo de outro país (a revisão aponta os nomes a trocar).

Os modelos gerais são gerados por `ferramentas/modelos/gerar.py` (`cd ferramentas/modelos && python3 gerar.py`). O catálogo (países, glossário, situações, ambientes, território, formato) está em `modelos/catalogo.json`; as regras do território em `modelos/condicoes.json`; as tarefas do dia em `modelos/tarefas.json`; os municípios em `modelos/br-municipios.json` (dados do IBGE, Censo 2022, via pacotes MIT `municipios-br` e `kelvins/municipios-brasileiros`).

## 7. Estrutura do código

```
app.js                  a aplicação: rotas, API, documentos, Excel
servidor.js             modo local: abre a porta e o navegador (node servidor.js)
api/index.js            modo online: a função da Vercel que entrega tudo ao app.js
lib/xlsx.js             leitura e escrita de .xlsx sem dependências
lib/esquema.js          o simulado em abas de planilha
lib/armazenamento.js    modo local: catálogo, um .xlsx por simulado, gravação atómica e cópia de segurança
lib/armazenamento-pg.js modo online: o mesmo, no PostgreSQL do Supabase (transação por simulado)
lib/modelos.js          catálogo, municípios, escolha do modelo, criação de um simulado
lib/territorio.js       marcadores, glossário, curva do surto, boletim, regras do território (servidor e navegador)
lib/dias.js             o motor do modo em dias (limite, conclusão, liberar, devolver)
lib/validador.js        regras da revisão (servidor e navegador)
lib/sala.js             roteiro ao vivo, cronómetro, injects, contribuições, avaliação; o que cada papel pode ver
lib/imprimir.js         nota conceitual, guia do facilitador, material do participante, ficha, relatório (papel timbrado)
lib/idioma.js           o idioma de cada pedido no servidor (__() com o dicionário do navegador)
lib/manual.js           o manual em /manual, no papel timbrado, com sumário
modelos/                catálogo, regras, tarefas, municípios e os 17 modelos
publico/                construtor, sala (celular), mesa, painel da equipe; arte.js, cenas.js, dia.js
publico/js/i18n.js      idiomas: __('texto') troca o texto PT-BR pelo do dicionário (i18n-en.js, i18n-pt.js)
publico/manual/         o texto do manual em pt-BR.html, pt.html e en.html
ferramentas/modelos/    gerador dos modelos gerais
supabase/esquema.sql    as tabelas do modo online (o servidor cria-as sozinho no primeiro acesso)
vercel.json             a configuração da Vercel (região São Paulo; /midia e /manual são estáticos, o resto passa pela função)
vercel-estatico/        robots.txt, midia/ (capa, telas, legendas e o vídeo) e manual/ (o PDF da ferramenta)
testes/teste.js         node testes/teste.js — 27 verificações; com TESTE_PG=… corre no PostgreSQL (28)
```

`publico/js/arte.js` é o do Plantão IA (avatares, crachá, primitivas isométricas). `publico/js/cenas.js` desenha os sete ambientes e a moldura do território (horizonte, infraestrutura, estrada ou rio). `publico/js/dia.js` desenha o calendário, a corrida, o boletim e a curva.

## 8. Versão online: Vercel + Supabase

O mesmo código corre na Vercel. Quando existe `DATABASE_URL` (ou `POSTGRES_URL`, criada pela integração Supabase da Vercel), os dados vão para o PostgreSQL em vez das planilhas. O passo a passo de publicação está no documento «Construtor de Simulados — publicar na Vercel e no Supabase».

- **Banco:** esquema `construtor`, fora da API pública do Supabase e com RLS ligado: `simulados`, `presenca`, `aplicacoes` e as vistas `v_participantes`, `v_contribuicoes`, `v_avaliacao`.
- **Concorrência:** cada mudança é uma transação com a linha do simulado bloqueada.
- **Construtor online:** exige a senha `CHAVE_CONSTRUTOR`. Participantes entram com o código da sala.
- **Região:** função em São Paulo (`gru1`); o projeto do Supabase deve ficar em São Paulo (`sa-east-1`).
- **Não indexado:** `robots.txt` e o cabeçalho `X-Robots-Tag`.

## Variáveis (opcionais)

| Variável | Para quê | Padrão |
|---|---|---|
| `PORTA` | porta do servidor | 3000 (tenta as seguintes se estiver ocupada) |
| `DADOS` | pasta dos dados | `dados/` |
| `DOMINIO` | domínio raiz dos subdomínios | `localhost` |
| `CHAVE_CONSTRUTOR` | abre o construtor fora deste computador (cabeçalho `X-Chave-Construtor`) | — |
| `ABRIR=0` | não abre o navegador ao iniciar | — |
| `DATABASE_URL` | liga o modo online (PostgreSQL / Supabase, *transaction pooler*, porta 6543) | — |
| `URL_PUBLICA` | endereço público usado nos links e no QR (na Vercel é descoberto sozinho) | — |
| `PG_CA` | certificado do Supabase, para verificar o TLS (opcional) | — |

## Idiomas (como acrescentar ou corrigir um texto)

- O código é escrito em **português do Brasil**. Todo texto visível passa por `__('…')` (no navegador e no servidor).
- As traduções ficam em `publico/js/i18n-en.js` (inglês) e `publico/js/i18n-pt.js` (Portugal e África): cada linha é `"texto em PT-BR": "tradução"`. O que não estiver no dicionário aparece em PT-BR.
- Para um texto novo: escreva-o com `__('Texto novo')` e acrescente a linha nos dois dicionários. Textos com números ou nomes no meio: `__('Dia {n} de {t}', { n: 3, t: 21 })`.
- Os nomes de campos e valores internos (`'dias'`, `'internet'`, `'fossa'`, os marcadores `{casos}`…) **não** passam por `__()`.
- Idioma das telas: seletor 🌐 (fica salvo no navegador; `?lang=en` na URL também vale). Idioma do simulado: assistente, passo 6, e editor, Identificação.
- O manual: edite `publico/manual/<idioma>.html`; o PDF sai de `/manual?lang=…` → Imprimir → Salvar como PDF (A4).
