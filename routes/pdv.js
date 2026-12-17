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
const fs = require('fs');

const satelliteRoot = path.resolve(__dirname, '..');
const coreIrmaoPath = path.resolve(satelliteRoot, '..', 'fulltime-core');
const sharedMod = fs.existsSync(coreIrmaoPath)
  ? require(path.join(coreIrmaoPath, 'private', 'js', 'shared'))
  : require('fulltime-core/utils/shared');
const sharedCore = typeof sharedMod.criarShared === 'function'
  ? sharedMod.criarShared(satelliteRoot)
  : sharedMod;
const { exigirAutenticacao, pool } = sharedCore;

const permMod = fs.existsSync(coreIrmaoPath)
  ? require(path.join(coreIrmaoPath, 'middlewares', 'permissoesMiddleware'))
  : require('fulltime-core/middlewares');
const { exigirPermissao } = typeof permMod.criarPermissoesMiddleware === 'function'
  ? permMod.criarPermissoesMiddleware(pool)
  : permMod;

const router = express.Router();

// Rota principal do PDV (/pdv)
router.get('/', exigirAutenticacao, exigirPermissao('produtos', 'visualizar'), (req, res) => {
  res.render('pdv/frenteDeCaixa', { currentPath: '/pdv', rotaAtual: '/pdv' });
});

module.exports = router;