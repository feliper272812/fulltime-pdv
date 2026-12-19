/* =========================================================
  ARQUIVO: fulltime-pdv/server.js
  SERVIDOR DO SATELITE FULLTIME PDV (OOP via FullTimeServer)
  Tecnologias: Node.js, Express, EJS, MySQL2, Pino
  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

const { FullTimeServer } = require('@fulltime/core');
const { registerAxRoutes } = require('./routes/axRoutes');

class FullTimePDVServer extends FullTimeServer {
  constructor() {
    super({
      appName: 'FullTime PDV',
      logPrefix: 'fulltime-pdv',
      rootDir: __dirname
    });
  }

  registerRoutes(app) {
    registerAxRoutes(app);
    app.get('/', (req, res) => res.redirect('/pdv'));
    app.use('/pdv', require('./routes/pdv'));
    app.use('/', require('./routes/pdv-api'));
  }
}

const server = new FullTimePDVServer();
server.start().catch((err) => {
  server.logger.fatal({ err }, 'Falha critica ao iniciar o FullTime PDV.');
  process.exitCode = 1;
});