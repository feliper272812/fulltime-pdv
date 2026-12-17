/* =========================================================
  ARQUIVO: routes/pdv-api.js

  ENDPOINTS DE CONSULTA LEVE DO BANCO COMPARTILHADO PARA O PDV

  Tecnologias:
- Node.js
- ExpressJS
- MySQL2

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
const { exigirAutenticacao, obterConexao } = sharedCore;
const formatarDocumento = sharedCore.formatarDocumento || ((doc) => String(doc || ''));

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

// Consulta de produtos no banco compartilhado para o PDV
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
    res.status(500).json({ erro: 'Não foi possível carregar os produtos.' });
  } finally {
    if (conn) await conn.end();
  }
});

// Consulta de clientes no banco compartilhado para o modal do PDV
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
      clientes: rows.map(c => ({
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

module.exports = router;