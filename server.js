/* =========================================================
  ARQUIVO: fulltime-pdv/server.js

  SERVIDOR DO SATELITE FULLTIME PDV (OOP via FullTimeServer)

  Tecnologias:
- Node.js
- Express
- EJS
- MySQL2
- Pino

  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

const { FullTimeServer } = require('@fulltime/core');
const { garantirTabelasVendas } = require('./private/js/vendas-schema');

class FullTimePDVServer extends FullTimeServer {
  constructor() {
    super({
      appName: 'FullTime PDV',
      logPrefix: 'fulltime-pdv',
      rootDir: __dirname
    });
  }

  async onInitDatabase(conn) {
    await garantirTabelasVendas(conn);
  }

  registerRoutes(app) {
    app.use((req, res, next) => (req.method === 'GET' && req.path === '/') ? res.redirect('/pdv') : next()); const layerPdv = app.router.stack.pop(); app.router.stack.unshift(layerPdv);
    app.use('/pdv', require('./routes/pdv'));
    app.use('/', require('./routes/pdv-api'));
  }
}

const server = new FullTimePDVServer();
server.start().catch((err) => {
  server.logger.fatal({ err }, 'Falha critica ao iniciar o FullTime PDV.');
  process.exitCode = 1;
});
