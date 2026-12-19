/* =========================================================
  ARQUIVO: private/js/vendas-schema.js

  SCHEMA E PERSISTENCIA TRANSACIONAL DE VENDAS DO PDV (MYSQL + CONTINGENCIA JSON)

  Tecnologias:
- Node.js
- MySQL2 (Transacoes ACID)
- FileSystem (Contingencia Offline)

  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

const fs = require('fs');
const path = require('path');

const CREATE_VENDAS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS vendas (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    uuid_venda VARCHAR(64) NOT NULL UNIQUE,
    cliente_id INT UNSIGNED NULL,
    cliente_nome VARCHAR(180) NOT NULL DEFAULT 'Consumidor Final',
    cliente_doc VARCHAR(30) DEFAULT '',
    forma_pagamento VARCHAR(40) NOT NULL DEFAULT 'Dinheiro',
    valor_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    valor_recebido DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    troco DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    usuario_id INT UNSIGNED NULL,
    origem_offline TINYINT(1) NOT NULL DEFAULT 0,
    data_venda DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

const CREATE_VENDA_ITENS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS venda_itens (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    venda_id INT UNSIGNED NOT NULL,
    produto_id INT UNSIGNED NULL,
    produto_nome VARCHAR(180) NOT NULL,
    unidade VARCHAR(10) NOT NULL DEFAULT 'UN',
    quantidade DECIMAL(12,3) NOT NULL DEFAULT 1.000,
    preco_unitario DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    CONSTRAINT fk_venda_itens_venda FOREIGN KEY (venda_id) REFERENCES vendas(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

async function garantirTabelasVendas(conexao) {
  await conexao.query(CREATE_VENDAS_TABLE_SQL);
  await conexao.query(CREATE_VENDA_ITENS_TABLE_SQL);
}

function normalizarPayloadVenda(dados, usuarioId = null) {
  const itensBrutos = Array.isArray(dados.itens) ? dados.itens : [];
  if (!itensBrutos.length) {
    throw new Error('A venda deve conter ao menos um item.');
  }

  const itens = itensBrutos.map((item) => {
    const qtd = Math.round(Number(item.qtd || item.quantidade || 0) * 1000) / 1000;
    const preco = Math.round(Number(item.preco || item.precoUnitario || 0) * 100) / 100;
    if (qtd <= 0 || preco < 0) {
      throw new Error('Quantidade ou preco invalido em um dos itens da venda.');
    }
    const subtotal = Math.round(qtd * preco * 100) / 100;
    return {
      produtoId: item.id ? Number(item.id) : null,
      produtoNome: String(item.nome || 'Item sem nome').slice(0, 180),
      unidade: String(item.unidade || 'UN').toUpperCase().slice(0, 10),
      quantidade: qtd,
      precoUnitario: preco,
      subtotal
    };
  });

  const valorTotal = Math.round(itens.reduce((acc, it) => acc + it.subtotal, 0) * 100) / 100;
  const formaPagamento = String(dados.formaPagamento || 'Dinheiro').trim().slice(0, 40) || 'Dinheiro';
  const valorRecebidoBruto = Number(dados.valorRecebido);
  const valorRecebido = Number.isFinite(valorRecebidoBruto) && valorRecebidoBruto > 0
    ? Math.round(valorRecebidoBruto * 100) / 100
    : valorTotal;
  const troco = formaPagamento.toLowerCase() === 'dinheiro' && valorRecebido > valorTotal
    ? Math.round((valorRecebido - valorTotal) * 100) / 100
    : 0;

  return {
    uuidVenda: String(dados.uuidVenda || `pdv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 64),
    clienteId: dados.clienteId ? Number(dados.clienteId) : null,
    clienteNome: String(dados.clienteNome || 'Consumidor Final').trim().slice(0, 180) || 'Consumidor Final',
    clienteDoc: String(dados.clienteDoc || '').trim().slice(0, 30),
    formaPagamento,
    valorTotal,
    valorRecebido,
    troco,
    usuarioId: usuarioId ? Number(usuarioId) : null,
    origemOffline: dados.origemOffline ? 1 : 0,
    dataVenda: dados.dataVenda ? new Date(dados.dataVenda) : new Date(),
    itens
  };
}

async function registrarVendaTransacional(conexao, vendaNorm) {
  await garantirTabelasVendas(conexao);

  const [existentes] = await conexao.query(
    'SELECT id, data_venda FROM vendas WHERE uuid_venda = ? LIMIT 1',
    [vendaNorm.uuidVenda]
  );
  if (existentes.length > 0) {
    return { id: existentes[0].id, duplicada: true, dataVenda: existentes[0].data_venda };
  }

  await conexao.beginTransaction();
  try {
    const [resVenda] = await conexao.query(
      `INSERT INTO vendas (uuid_venda, cliente_id, cliente_nome, cliente_doc, forma_pagamento, valor_total, valor_recebido, troco, usuario_id, origem_offline, data_venda)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        vendaNorm.uuidVenda,
        vendaNorm.clienteId,
        vendaNorm.clienteNome,
        vendaNorm.clienteDoc,
        vendaNorm.formaPagamento,
        vendaNorm.valorTotal,
        vendaNorm.valorRecebido,
        vendaNorm.troco,
        vendaNorm.usuarioId,
        vendaNorm.origemOffline,
        vendaNorm.dataVenda
      ]
    );
    const vendaId = Number(resVenda.insertId);

    for (const item of vendaNorm.itens) {
      await conexao.query(
        `INSERT INTO venda_itens (venda_id, produto_id, produto_nome, unidade, quantidade, preco_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [vendaId, item.produtoId, item.produtoNome, item.unidade, item.quantidade, item.precoUnitario, item.subtotal]
      );

      if (item.produtoId && Number.isInteger(item.produtoId) && item.produtoId > 0) {
        await conexao.query(
          'UPDATE produtos SET estoque = GREATEST(0, COALESCE(estoque, 0) - ?) WHERE id = ?',
          [item.quantidade, item.produtoId]
        );
      }
    }

    await conexao.commit();
    return { id: vendaId, duplicada: false, dataVenda: vendaNorm.dataVenda };
  } catch (err) {
    await conexao.rollback();
    throw err;
  }
}

function salvarVendaContingenciaJson(arquivoJson, vendaNorm) {
  const dir = path.dirname(arquivoJson);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  let pendentes = [];
  if (fs.existsSync(arquivoJson)) {
    try {
      const bruto = JSON.parse(fs.readFileSync(arquivoJson, 'utf8'));
      if (Array.isArray(bruto)) pendentes = bruto;
    } catch (_) {
      pendentes = [];
    }
  }
  if (!pendentes.some((v) => v.uuidVenda === vendaNorm.uuidVenda)) {
    pendentes.push({ ...vendaNorm, origemOffline: 1 });
    fs.writeFileSync(arquivoJson, JSON.stringify(pendentes, null, 2), 'utf8');
  }
  return pendentes.length;
}

function lerVendasContingenciaJson(arquivoJson) {
  if (!fs.existsSync(arquivoJson)) return [];
  try {
    const bruto = JSON.parse(fs.readFileSync(arquivoJson, 'utf8'));
    return Array.isArray(bruto) ? bruto : [];
  } catch (_) {
    return [];
  }
}

function removerVendasContingenciaJson(arquivoJson, uuidsSincronizados) {
  if (!fs.existsSync(arquivoJson)) return;
  const setOk = new Set(uuidsSincronizados);
  const restantes = lerVendasContingenciaJson(arquivoJson).filter((v) => !setOk.has(v.uuidVenda));
  if (restantes.length === 0) {
    fs.unlinkSync(arquivoJson);
  } else {
    fs.writeFileSync(arquivoJson, JSON.stringify(restantes, null, 2), 'utf8');
  }
}

module.exports = {
  garantirTabelasVendas,
  normalizarPayloadVenda,
  registrarVendaTransacional,
  salvarVendaContingenciaJson,
  lerVendasContingenciaJson,
  removerVendasContingenciaJson
};