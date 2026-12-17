/* =========================================================
  ARQUIVO: fulltime-pdv/server.js
  SERVIDOR DO SATELITE FULLTIME PDV (OOP via FullTimeServer)
  Tecnologias: Node.js, Express, EJS, MySQL2, Pino
  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

// === BIBLIOTECAS E DEPENDENCIAS (NODE.JS / CORE) ===
const path = require('path');
const fs = require('fs');
const coreIrmaoPath = path.resolve(__dirname, '..', 'fulltime-core');
const { FullTimeServer } = fs.existsSync(coreIrmaoPath)
  ? require(coreIrmaoPath)
  : require('fulltime-core');

// === CLASSE DO SERVIDOR SATELITE (SPOKE) ===
class FullTimePDVServer extends FullTimeServer {
  constructor() {
    super({
      appName: 'FullTime PDV',
      logPrefix: 'fulltime-pdv',
      rootDir: __dirname,
      modoBackoffice: 'retaguarda'
    });
  }

  // === ROTAS E ENDPOINTS (HTTP / API) ===
  registerRoutes(app) {
    app.get('/', (req, res) => res.redirect('/pdv'));
    app.use('/pdv', require('./routes/pdv'));
    app.use('/', require('./routes/pdv-api'));
  }
}

// === INICIALIZACAO DA INSTANCIA ===
const server = new FullTimePDVServer();
server.start().catch((err) => {
  server.logger.fatal({ err }, 'Falha critica ao iniciar o FullTime PDV.');
  process.exitCode = 1;
});