/* =========================================================
  ARQUIVO: routes/pdv.js

  ROTAS DO MÓDULO PDV - FRENTE DE CAIXA

  Tecnologias:
- Node.js
- Express.js
- EJS (Embedded JavaScript)

  Tema:
- Light
- Dark
- Auto

  Autor: Felipe Rodrigues - FullTime Technology (Otimizado 2026)
========================================================= */

const express = require('express');
const path = require('path');
const sharedMod = require('@fulltime/core/private/js/shared');
const { criarPermissoesMiddleware } = require('@fulltime/core/middlewares/permissoesMiddleware');

const satelliteRoot = path.resolve(__dirname, '..');
const { exigirAutenticacao, pool } = typeof sharedMod.criarShared === 'function' ? sharedMod.criarShared(satelliteRoot) : sharedMod;
const { exigirPermissao } = criarPermissoesMiddleware(pool);

const router = express.Router();

// Rota principal do PDV (/pdv)
router.get('/', exigirAutenticacao, exigirPermissao('produtos', 'visualizar'), (req, res) => {
  res.render('pdv/frenteDeCaixa', { currentPath: '/pdv', rotaAtual: '/pdv' });
});

module.exports = router;