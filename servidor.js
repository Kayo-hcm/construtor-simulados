/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — servidor local (MVP).

   node servidor.js            → abre http://localhost:3000
   Sem dependências: só o Node (versão 18 ou mais nova).

   Endereços
     http://localhost:3000/                       o construtor (só neste computador)
     http://simulado1.localhost:3000/             a sala do simulado 1 (subdomínio)
     http://localhost:3000/s/simulado1/           a mesma sala, por caminho
     http://<IP da rede>:3000/s/simulado1/        a sala para os celulares na mesma rede Wi-Fi
     …/mesa  …/equipe#k=CHAVE  …/imprimir/nota?k=CHAVE  …/excel?k=CHAVE

   Variáveis (opcionais): PORTA, DOMINIO (padrão localhost), DADOS (pasta dos dados),
   CHAVE_CONSTRUTOR (abre o construtor fora deste computador), ABRIR=0 (não abre o navegador).
   Com DATABASE_URL os dados vão para o PostgreSQL (é o modo da versão online; ver app.js).
   ========================================================================== */
'use strict';
const http = require('http');
const { exec } = require('child_process');
const app = require('./app');

const PORTA_INICIAL = parseInt(process.env.PORTA || process.env.PORT || '3000', 10);

function abrirNavegador(u) {
  if (process.env.ABRIR === '0') return;
  const cmd = process.platform === 'win32' ? 'start "" "' + u + '"' : process.platform === 'darwin' ? 'open "' + u + '"' : 'xdg-open "' + u + '"';
  exec(cmd, () => {});
}

function iniciar(porta, tentativas) {
  const srv = http.createServer((req, res) => { app.tratar(req, res); });
  srv.on('error', e => {
    if (e.code === 'EADDRINUSE' && tentativas > 0) { console.log('A porta ' + porta + ' está ocupada; a tentar ' + (porta + 1) + '…'); iniciar(porta + 1, tentativas - 1); }
    else { console.error('Não consegui abrir o servidor:', e.message); process.exit(1); }
  });
  srv.listen(porta, () => {
    app.config.porta = porta;
    const ips = app.ipsDaRede();
    console.log('\n  CONSTRUTOR DE SIMULADOS · dotLAB Brazil · parceria com o ProEpi');
    console.log('  ─────────────────────────────────────────────────────────────');
    console.log('  Página inicial: http://localhost:' + porta + '/');
    console.log('  Construtor:  http://localhost:' + porta + '/construtor');
    console.log('  Salas:       http://simulado1.' + (app.DOMINIO || 'localhost') + ':' + porta + '/  (ou http://localhost:' + porta + '/s/simulado1/)');
    if (ips.length) console.log('  Celulares:   http://' + ips[0] + ':' + porta + '/s/simuladoN/  (mesma rede Wi-Fi)');
    console.log('  Dados:       ' + app.armazem.pasta);
    console.log('  Para parar:  Ctrl + C\n');
    abrirNavegador('http://localhost:' + porta + '/construtor');
  });
  return srv;
}

let servidor = null;
Promise.resolve(app.armazem.iniciar()).then(() => { servidor = iniciar(PORTA_INICIAL, 10); })
  .catch(e => { console.error('Não consegui abrir os dados:', e.message); process.exit(1); });
function sair() { try { app.armazem.descarregar(); } catch (e) { console.error(e); } process.exit(0); }
process.on('SIGINT', sair);
process.on('SIGTERM', sair);

module.exports = { get servidor() { return servidor; }, armazem: app.armazem };
