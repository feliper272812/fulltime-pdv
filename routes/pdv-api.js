/* =========================================================
  ARQUIVO: routes/pdv-api.js

  ENDPOINTS DE CONSULTA, VENDA TRANSACIONAL E CONTINGENCIA OFFLINE DO PDV

  Tecnologias:
- Node.js
- ExpressJS
- MySQL2
- FileSystem (Contingencia JSON)

  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

const express = require('express');
const path = require('path');
const sharedMod = require('@fulltime/core/private/js/shared');
const {
  normalizarPayloadVenda,
  registrarVendaTransacional,
  salvarVendaContingenciaJson,
  lerVendasContingenciaJson,
  removerVendasContingenciaJson
} = require('../private/js/vendas-schema');

const satelliteRoot = path.resolve(__dirname, '..');
const sharedCore = typeof sharedMod.criarShared === 'function' ? sharedMod.criarShared(satelliteRoot) : sharedMod;
const { exigirAutenticacao, obterConexao } = sharedCore;
const formatarDocumento = sharedCore.formatarDocumento || ((doc) => String(doc || ''));

const ARQUIVO_CONTINGENCIA_JSON = path.join(satelliteRoot, 'data', 'vendas-offline.json');
const router = express.Router();

function produtoParaView(registro) {
  const nomeArquivoImagem = registro.nome_arquivo_imagem || '';
  const imagemBase64 = registro.imagem_base64 || '';
  const caminhoImagem = /^(https?:|data:|blob:|\/)/i.test(nomeArquivoImagem)
    ? nomeArquivoImagem
    : nomeArquivoImagem
      ? `/images/Produtos/${encodeURIComponent(path.basename(nomeArquivoImagem.replace(/\\/g, '/')))}`
      : '';

  return {
    id: registro.id,
    codigo: registro.codigo || '',
    codigoBarras: registro.codigo_barras || '',
    sku: registro.sku || '',
    nome: registro.nome || '',
    marca: registro.marca || '',
    categoria: registro.categoria || '',
    unidade: registro.unidade || 'UN',
    ncm: registro.ncm || '',
    cest: registro.cest || '',
    precoCusto: registro.preco_custo,
    precoVenda: registro.preco_venda,
    estoque: registro.estoque,
    estoqueMinimo: registro.estoque_minimo,
    status: registro.status || 'Ativo',
    descricao: registro.descricao || '',
    imagem: imagemBase64 || caminhoImagem
  };
}

router.get('/api/pdv/ping', exigirAutenticacao, async (req, res) => {
  let conn;
  const pendentesHost = lerVendasContingenciaJson(ARQUIVO_CONTINGENCIA_JSON).length;
  try {
    conn = await obterConexao();
    await conn.query('SELECT 1');
    res.json({ online: true, mysql: true, pendentesHost });
  } catch (err) {
    res.status(503).json({ online: true, mysql: false, pendentesHost, erro: err.message });
  } finally {
    if (conn) await conn.end();
  }
});

router.get('/api/produtos', exigirAutenticacao, async (req, res) => {
  let conn;
  const busca = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const filtro = `%${busca}%`;
  try {
    conn = await obterConexao();
    const [registros] = await conn.execute(
      `SELECT *
       FROM produtos
       WHERE ? = ''
          OR nome LIKE ?
          OR codigo LIKE ?
          OR codigo_barras LIKE ?
          OR sku LIKE ?
          OR marca LIKE ?
          OR categoria LIKE ?
          OR CAST(estoque AS CHAR) LIKE ?
       ORDER BY id DESC`,
      [busca, filtro, filtro, filtro, filtro, filtro, filtro, filtro]
    );
    res.json(registros.map(produtoParaView));
  } catch (err) {
    req.log.error({ err }, 'Erro MySQL na API /api/produtos do PDV');
    res.status(500).json({ erro: 'Nao foi possivel carregar os produtos.' });
  } finally {
    if (conn) await conn.end();
  }
});

router.get('/api/clientes/buscar', exigirAutenticacao, async (req, res, next) => {
  let conn;
  try {
    conn = await obterConexao();
    const termo = String(req.query.q || '').trim();
    const condicoes = [];
    const params = [];

    if (termo) {
      const like = `%${termo}%`;
      const docLimpo = termo.replace(/\D/g, '');
      condicoes.push(`(
        nome_razao LIKE ? OR nome_fantasia LIKE ? OR documento LIKE ? OR
        email LIKE ? OR cidade LIKE ? OR rua LIKE ?
      )`);
      params.push(like, like, docLimpo ? `%${docLimpo}%` : like, like, like, like);
    }

    const where = condicoes.length ? `WHERE ${condicoes.join(' AND ')}` : '';
    const [rows] = await conn.query(
      `SELECT * FROM clientes ${where} ORDER BY nome_razao ASC, id DESC LIMIT 20`,
      params
    );

    res.json({
      clientes: rows.map((c) => ({
        id: c.id,
        tipo: c.tipo,
        documento: c.documento,
        documentoFormatado: formatarDocumento(c.documento),
        nomeRazao: c.nome_razao,
        nomeFantasia: c.nome_fantasia,
        telefone: c.telefone,
        celular: c.celular,
        email: c.email,
        cidade: c.cidade,
        estado: c.estado
      }))
    });
  } catch (err) {
    next(err);
  } finally {
    if (conn) await conn.end();
  }
});

router.post('/api/pdv/vendas', exigirAutenticacao, async (req, res) => {
  const usuarioId = req.session?.usuario?.id || null;
  let vendaNorm;
  try {
    vendaNorm = normalizarPayloadVenda(req.body || {}, usuarioId);
  } catch (errVal) {
    return res.status(400).json({ erro: errVal.message });
  }

  let conn;
  try {
    conn = await obterConexao();
    const gravada = await registrarVendaTransacional(conn, vendaNorm);
    return res.status(201).json({
      ok: true,
      modo: 'mysql',
      vendaId: gravada.id,
      uuidVenda: vendaNorm.uuidVenda,
      valorTotal: vendaNorm.valorTotal,
      valorRecebido: vendaNorm.valorRecebido,
      troco: vendaNorm.troco,
      formaPagamento: vendaNorm.formaPagamento,
      dataHora: gravada.dataVenda
    });
  } catch (errDb) {
    req.log.warn({ err: errDb }, 'MySQL indisponivel no PDV. Gravando venda em contingencia JSON.');
    const totalFila = salvarVendaContingenciaJson(ARQUIVO_CONTINGENCIA_JSON, vendaNorm);
    return res.status(202).json({
      ok: true,
      modo: 'contingencia_json',
      vendaId: null,
      uuidVenda: vendaNorm.uuidVenda,
      valorTotal: vendaNorm.valorTotal,
      valorRecebido: vendaNorm.valorRecebido,
      troco: vendaNorm.troco,
      formaPagamento: vendaNorm.formaPagamento,
      dataHora: vendaNorm.dataVenda,
      pendentesHost: totalFila
    });
  } finally {
    if (conn) await conn.end();
  }
});

router.post('/api/pdv/vendas/sincronizar', exigirAutenticacao, async (req, res) => {
  const usuarioId = req.session?.usuario?.id || null;
  const loteCliente = Array.isArray(req.body?.vendas) ? req.body.vendas : [];
  const loteHost = lerVendasContingenciaJson(ARQUIVO_CONTINGENCIA_JSON);

  const mapaUnico = new Map();
  for (const raw of [...loteHost, ...loteCliente]) {
    try {
      const norm = normalizarPayloadVenda({ ...raw, origemOffline: true }, raw.usuarioId || usuarioId);
      mapaUnico.set(norm.uuidVenda, norm);
    } catch (_) {}
  }

  if (mapaUnico.size === 0) {
    return res.json({ ok: true, sincronizadas: 0, uuidsSincronizados: [] });
  }

  let conn;
  const uuidsSincronizados = [];
  try {
    conn = await obterConexao();
    for (const vendaNorm of mapaUnico.values()) {
      await registrarVendaTransacional(conn, vendaNorm);
      uuidsSincronizados.push(vendaNorm.uuidVenda);
    }
    removerVendasContingenciaJson(ARQUIVO_CONTINGENCIA_JSON, uuidsSincronizados);
    return res.json({
      ok: true,
      sincronizadas: uuidsSincronizados.length,
      uuidsSincronizados
    });
  } catch (err) {
    if (uuidsSincronizados.length > 0) {
      removerVendasContingenciaJson(ARQUIVO_CONTINGENCIA_JSON, uuidsSincronizados);
    }
    return res.status(503).json({
      ok: false,
      erro: 'Banco de dados ainda indisponivel para sincronizacao.',
      sincronizadas: uuidsSincronizados.length,
      uuidsSincronizados
    });
  } finally {
    if (conn) await conn.end();
  }
});

module.exports = router;