const test = require('node:test');
const assert = require('node:assert/strict');
const pdvRouter = require('../routes/pdv');
const pdvApiRouter = require('../routes/pdv-api');

test('rotas do PDV devem exportar routers Express validos', () => {
  assert.equal(typeof pdvRouter, 'function');
  assert.equal(typeof pdvApiRouter, 'function');
  assert.ok(Array.isArray(pdvRouter.stack) && pdvRouter.stack.length > 0);
  assert.ok(Array.isArray(pdvApiRouter.stack) && pdvApiRouter.stack.length >= 2);
});