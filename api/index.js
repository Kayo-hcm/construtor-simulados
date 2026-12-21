/* Vercel: todas as rotas chegam aqui (ver vercel.json) e seguem para a mesma aplicação do modo local. */
'use strict';
const app = require('../app');

module.exports = async function (req, res) {
  await app.tratar(req, res);
};
