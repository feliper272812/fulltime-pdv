/* =========================================================
  ARQUIVO: test/vendas-offline.test.js

  TESTES DE PERSISTENCIA TRANSACIONAL E CONTINGENCIA OFFLINE JSON DO PDV

  Tecnologias:
- Node.js (node:test)
- FileSystem (Contingencia JSON)
- MySQL2 Mock (Transacoes ACID)

  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  normalizarPayloadVenda,
  registrarVendaTransacional,
  salvarVendaContingenciaJson,
  lerVendasContingenciaJson,
  removerVendasContingenciaJson
} = require('../private/js/vendas-schema');

test('contingencia JSON grava, evita duplicidade por uuidVenda e apaga arquivo apos sincronizar', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-pdv-off-'));
  const arq = path.join(dir, 'vendas-offline.json');

  const v1 = normalizarPayloadVenda({
    uuidVenda: 'uuid-teste-001',
    formaPagamento: 'Dinheiro',
    valorRecebido: 50,
    itens: [{ id: 10, nome: 'Cafe 500g', unidade: 'UN', qtd: 2, preco: 18.5 }]
  });

  assert.equal(v1.valorTotal, 37);
  assert.equal(v1.troco, 13);

  assert.equal(salvarVendaContingenciaJson(arq, v1), 1);
  assert.equal(salvarVendaContingenciaJson(arq, v1), 1);
  assert.equal(lerVendasContingenciaJson(arq).length, 1);

  removerVendasContingenciaJson(arq, ['uuid-teste-001']);
  assert.equal(fs.existsSync(arq), false);
});

test('registrarVendaTransacional insere venda, itens e baixa estoque no MySQL', async () => {
  const queries = [];
  let estoqueAtual = 20;
  const connMock = {
    async beginTransaction() { queries.push('BEGIN'); },
    async commit() { queries.push('COMMIT'); },
    async rollback() { queries.push('ROLLBACK'); },
    async query(sql, params = []) {
      const q = String(sql).trim();
      queries.push(q);
      if (q.startsWith('SELECT id, data_venda FROM vendas')) return [[]];
      if (q.startsWith('INSERT INTO vendas')) return [{ insertId: 77 }];
      if (q.startsWith('UPDATE produtos SET estoque')) {
        estoqueAtual -= Number(params[0]);
        return [{ affectedRows: 1 }];
      }
      return [[]];
    }
  };

  const venda = normalizarPayloadVenda({
    uuidVenda: 'uuid-sql-77',
    formaPagamento: 'PIX',
    itens: [{ id: 5, nome: 'Acucar 1kg', unidade: 'UN', qtd: 3, preco: 4.5 }]
  });

  const res = await registrarVendaTransacional(connMock, venda);
  assert.equal(res.id, 77);
  assert.equal(res.duplicada, false);
  assert.equal(estoqueAtual, 17);
  assert.ok(queries.includes('BEGIN'));
  assert.ok(queries.includes('COMMIT'));
});