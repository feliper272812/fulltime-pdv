/* =========================================================
  ARQUIVO: public/js/pdv/pdv.js

  LOGICA OFFLINE-FIRST DE FRENTE DE CAIXA (PDV), PAGAMENTO E CUPOM TERMICO

  Tecnologias:
- ES6+ JavaScript
- Fetch API / LocalStorage
- FTDomBus Delegation
- Window Print (80mm)

  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

const CART_STORAGE_KEY = 'PDV_CARRINHO';
const PRODUTOS_CACHE_KEY = 'PDV_PRODUTOS_CACHE';
const FILA_OFFLINE_KEY = 'PDV_VENDAS_OFFLINE';

const PLACEHOLDER_IMG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://w3.org" width="80" height="80" viewBox="0 0 80 80">' +
  '<rect width="80" height="80" fill="#e9ecef"/>' +
  '<text x="40" y="45" font-family="Arial, sans-serif" font-size="12" text-anchor="middle" fill="#6c757d">Sem foto</text>' +
  '</svg>'
);

let produtos = [];
let carrinho = [];
let sincronizandoFila = false;
let statusServidorOnline = true;
let pendentesNoHost = 0;

function obterFilaOffline() {
  try {
    const lista = JSON.parse(localStorage.getItem(FILA_OFFLINE_KEY) || '[]');
    return Array.isArray(lista) ? lista : [];
  } catch (_) {
    return [];
  }
}

function salvarFilaOffline(lista) {
  localStorage.setItem(FILA_OFFLINE_KEY, JSON.stringify(lista));
  atualizarBadgeStatusPdv();
}

function atualizarBadgeStatusPdv() {
  const badge = document.getElementById('badgeStatusPdv');
  if (!badge) return;
  const totalFila = obterFilaOffline().length + Number(pendentesNoHost || 0);
  const onlineNavegador = navigator.onLine !== false && statusServidorOnline;

  if (onlineNavegador && totalFila === 0) {
    badge.className = 'btn btn-sm btn-success border-light fw-semibold py-0 px-2';
    badge.textContent = '🟢 Online';
    badge.title = 'Conectado ao servidor e MySQL. Nenhuma venda pendente.';
  } else if (onlineNavegador && totalFila > 0) {
    badge.className = 'btn btn-sm btn-info text-dark border-light fw-semibold py-0 px-2';
    badge.textContent = `🔄 Sincronizando (${totalFila})...`;
    badge.title = 'Clique para sincronizar vendas pendentes agora.';
  } else {
    badge.className = 'btn btn-sm btn-warning text-dark border-dark fw-bold py-0 px-2';
    badge.textContent = totalFila > 0 ? `🟡 Offline (${totalFila} na fila)` : '🟡 Modo Offline';
    badge.title = 'Sem conexao com o banco. As vendas continuam sendo gravadas localmente.';
  }
}

async function sincronizarVendasPendentes() {
  if (sincronizandoFila) return;
  const filaLocal = obterFilaOffline();
  if (filaLocal.length === 0 && pendentesNoHost === 0) {
    atualizarBadgeStatusPdv();
    return;
  }

  sincronizandoFila = true;
  atualizarBadgeStatusPdv();
  try {
    const resp = await fetch('/api/pdv/vendas/sincronizar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendas: filaLocal })
    });
    if (!resp.ok) {
      statusServidorOnline = false;
      return;
    }
    const dados = await resp.json();
    statusServidorOnline = true;
    if (dados.ok) {
      const okSet = new Set(dados.uuidsSincronizados || []);
      const restantes = filaLocal.filter((v) => !okSet.has(v.uuidVenda));
      salvarFilaOffline(restantes);
      pendentesNoHost = 0;
      await carregarProdutos(true);
    }
  } catch (_) {
    statusServidorOnline = false;
  } finally {
    sincronizandoFila = false;
    atualizarBadgeStatusPdv();
  }
}

async function verificarConexaoPDV() {
  if (navigator.onLine === false) {
    statusServidorOnline = false;
    atualizarBadgeStatusPdv();
    return;
  }
  try {
    const resp = await fetch('/api/pdv/ping', { cache: 'no-store' });
    if (resp.ok) {
      const info = await resp.json();
      statusServidorOnline = Boolean(info.mysql);
      pendentesNoHost = Number(info.pendentesHost || 0);
      if (statusServidorOnline && (obterFilaOffline().length > 0 || pendentesNoHost > 0)) {
        await sincronizarVendasPendentes();
      }
    } else {
      statusServidorOnline = false;
    }
  } catch (_) {
    statusServidorOnline = false;
  }
  atualizarBadgeStatusPdv();
}

async function inicializarPDV() {
  await carregarProdutos(false);
  carregarCarrinhoSalvo();
  renderizarProdutos();
  atualizarCarrinho();
  atualizarBadgeStatusPdv();

  registrarDelegacaoPDV();
  window.ononline = () => {
    statusServidorOnline = true;
    sincronizarVendasPendentes();
  };
  window.onoffline = () => {
    statusServidorOnline = false;
    atualizarBadgeStatusPdv();
  };
  window.setInterval(verificarConexaoPDV, 15000);
  verificarConexaoPDV();

  const campoCodigo = document.getElementById('busca');
  if (campoCodigo) campoCodigo.focus();
}

function registrarDelegacaoPDV() {
  if (!window.FTDom || typeof window.FTDom.registrarPlugin !== 'function') {
    window.setTimeout(registrarDelegacaoPDV, 50);
    return;
  }

  window.FTDom.registrarPlugin('id', {
    nome: 'pdv-inputs-plugin',
    handle(evento, alvo) {
      if (evento.type === 'input') {
        if (alvo.id === 'quant') quantidadeProduto();
        if (alvo.id === 'busca') filtrarProdutos();
        if (alvo.id === 'pagValorRecebido') atualizarCalculoTroco();
      }
      if (evento.type === 'change' && alvo.id === 'pagFormaPagamento') {
        alternarCampoValorRecebido();
      }
    }
  });
}

if (document.readyState === 'loading') {
  window.setTimeout(inicializarPDV, 40);
} else {
  inicializarPDV();
}

async function carregarProdutos(silencioso = false) {
  try {
    const resposta = await fetch('/api/produtos', { cache: 'no-store' });
    if (resposta.redirected) {
      window.location.href = '/';
      return false;
    }
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const dados = await resposta.json();
    if (!Array.isArray(dados)) throw new Error('Lista invalida');
    produtos = dados;
    statusServidorOnline = true;
    localStorage.setItem(PRODUTOS_CACHE_KEY, JSON.stringify(dados));
    if (silencioso) renderizarProdutos();
    return true;
  } catch (erro) {
    statusServidorOnline = false;
    const cache = JSON.parse(localStorage.getItem(PRODUTOS_CACHE_KEY) || '[]');
    if (Array.isArray(cache) && cache.length > 0) {
      produtos = cache;
      return true;
    }
    if (!silencioso) console.error('[PDV] Sem cache local e sem conexao:', erro);
    return false;
  }
}

function escaparHTML(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (caractere) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[caractere]);
}

function carregarCarrinhoSalvo() {
  carrinho = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
}

function salvarCarrinhoNoStorage() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(carrinho));
}

function renderizarProdutos(lista = produtos) {
  const div = document.getElementById('listaProdutos');
  if (!div) return;
  if (lista.length === 0) {
    div.innerHTML = '<div class="col-12 text-center text-muted py-5">Nenhum produto encontrado.</div>';
    return;
  }
  div.innerHTML = lista.map((p) => {
    const nomeImagem = p.nomeArquivoImagem || p.imagem || '';
    const pastaLocal = p.local || './imagens/produtos/';
    let caminhoImagem = PLACEHOLDER_IMG;

    if (p.imagemSrc) caminhoImagem = p.imagemSrc;
    else if (p.imagemBase64) caminhoImagem = p.imagemBase64;
    else if (nomeImagem) {
      caminhoImagem = (nomeImagem.startsWith('http') || nomeImagem.startsWith('./') || nomeImagem.startsWith('/') || nomeImagem.startsWith('data:'))
        ? nomeImagem
        : (pastaLocal + nomeImagem);
    }

    const idProduto = p.id;
    const precoVenda = p.precoVenda || p.preco || 0;
    const codBarsExibir = p.codigoBarras || '—';

    return `
      <div class="col-md-6">
        <div class="card produto-card shadow-sm h-100 overflow-hidden" data-ft-action="adicionarCarrinhoPorID" data-ft-arg="${escaparHTML(idProduto)}">
          <div class="row g-0 h-100 align-items-center">
            <div class="col-4 bg-light d-flex justify-content-center p-2" style="height: 100px;">
              <img src="${escaparHTML(caminhoImagem)}" class="img-fluid rounded object-fit-contain" style="max-height: 80px; max-width: 80px;" alt="${escaparHTML(p.nome || '')}">
            </div>
            <div class="col-8">
              <div class="card-body p-2 text-start">
                <div class="fw-bold text-truncate text-body" style="font-size: 0.9rem;" title="${escaparHTML(p.nome || '')}">${escaparHTML(p.nome || '')}</div>
                <small class="text-muted d-block" style="font-size: 0.75rem;">Codigo: ${escaparHTML(p.codigo || idProduto || '')} | Est: ${escaparHTML(p.estoque ?? 0)}</small>
                <small class="text-muted d-block text-truncate" style="font-size: 0.72rem;">EAN: ${escaparHTML(codBarsExibir)}</small>
                <div class="text-success fw-bold mt-1" style="font-size: 0.9rem;">R$ ${Number(precoVenda).toFixed(2).replace('.', ',')}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}
function filtrarProdutos() {
  const campo = document.getElementById('busca');
  if (!campo) return;
  const termo = campo.value.toLowerCase().trim();
  const filtrados = produtos.filter((p) =>
    (p.nome || '').toLowerCase().includes(termo) ||
    (p.codigo || p.id || '').toString().toLowerCase().includes(termo) ||
    (p.codigoBarras || '').toString().toLowerCase().includes(termo)
  );
  renderizarProdutos(filtrados);
  if (termo) {
    const itemId = produtos.find((p) =>
      (p.codigo || p.id || '').toString().toLowerCase() === termo ||
      (p.codigoBarras || '').toString().toLowerCase() === termo
    );
    atualizarCamposDetalhe(itemId || null);
  } else {
    atualizarCamposDetalhe(null);
  }
}

function atualizarCamposDetalhe(produto) {
  const d = document.getElementById('exibirDescricao');
  const un = document.getElementById('exibirUnidade');
  if (d) d.value = produto ? (produto.descricao || produto.nome || '') : '';
  if (un) un.value = produto ? (produto.unidade || 'UN') : '';
}

function buscarProduto() {
  const campo = document.getElementById('busca');
  if (!campo) return;
  const cod = campo.value.trim().toUpperCase();
  if (!cod) {
    alert('Por favor, insira o codigo ou nome do produto.');
    return;
  }
  const achado = produtos.find((p) =>
    (p.codigo || p.id || '').toString().toUpperCase() === cod ||
    (p.codigoBarras || '').toString() === cod
  );
  if (achado) {
    atualizarCamposDetalhe(achado);
    adicionarCarrinhoDirect(achado, achado.id);
    campo.value = '';
    campo.focus();
    filtrarProdutos();
  } else {
    atualizarCamposDetalhe(null);
    alert('Produto nao encontrado para o codigo [ ' + cod + ' ].');
    campo.focus();
  }
}

function quantidadeProduto() {
  const campo = document.getElementById('quant');
  if (!campo) return;
  let v = campo.value.replace(/[^\d.,]/g, '');
  const pos = v.search(/[.,]/);
  if (pos !== -1) v = v.slice(0, pos) + ',' + v.slice(pos + 1).replace(/[.,]/g, '').slice(0, 3);
  campo.value = v.replace(/^0+(?=\d)/, '');
}

function obterQuantidadeSelecionada() {
  const campo = document.getElementById('quant');
  if (!campo) return 1;
  const val = parseFloat(campo.value.replace(',', '.'));
  return (!val || val <= 0) ? 1 : Math.round(val * 1000) / 1000;
}

function ehUnidadeKg(u) { return String(u || '').trim().toUpperCase() === 'KG'; }
function arredondarQtd(v) { return Math.round(v * 1000) / 1000; }
function formatarQtd(item) { return ehUnidadeKg(item.unidade) ? Number(item.qtd).toFixed(3).replace('.', ',') + ' Kg' : String(item.qtd); }

function adicionarCarrinhoPorID(id) {
  const prod = produtos.find((p) => String(p.id) === String(id));
  if (!prod) return;
  atualizarCamposDetalhe(prod);
  adicionarCarrinhoDirect(prod, id);
}

function adicionarCarrinhoDirect(prod, id) {
  const ehKg = ehUnidadeKg(prod.unidade);
  const qtd = obterQuantidadeSelecionada();
  if (!ehKg && !Number.isInteger(qtd)) {
    alert('Este produto e vendido por unidade e nao aceita quantidade fracionada.');
    return;
  }
  const item = carrinho.find((i) => String(i.id) === String(id));
  const preco = Number(prod.precoVenda || prod.preco || 0);
  if (item) {
    item.qtd = arredondarQtd(item.qtd + qtd);
  } else {
    carrinho.push({ id, nome: prod.nome || 'Produto', preco, qtd, unidade: ehKg ? 'KG' : (prod.unidade || 'UN') });
  }
  atualizarCarrinho();
  const cq = document.getElementById('quant');
  if (cq) cq.value = '';
}

function calcularTotalCarrinho() {
  return Math.round(carrinho.reduce((acc, i) => acc + Math.round(i.preco * i.qtd * 100) / 100, 0) * 100) / 100;
}

function atualizarCarrinho() {
  const div = document.getElementById('carrinho');
  const spanTotal = document.getElementById('total');
  if (!div) return;
  if (carrinho.length === 0) {
    div.innerHTML = '<p class="text-muted small py-4 text-center">Nenhum item no carrinho.</p>';
    if (spanTotal) spanTotal.innerText = '0,00';
    salvarCarrinhoNoStorage();
    return;
  }
  const total = calcularTotalCarrinho();
  div.innerHTML = carrinho.map((i) => {
    const sub = Math.round(i.preco * i.qtd * 100) / 100;
    return '<div class="py-2 border-bottom border-secondary-subtle" style="font-size: 0.88rem;"><div class="carrinho-linha">' +
      '<div class="d-flex align-items-center me-2">' +
      '<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1 fw-bold" style="font-size: 0.7rem; line-height: 1;" data-ft-action="alterarQuantidade" data-ft-arg="' + escaparHTML(i.id) + '" data-ft-arg2="-1">-</button>' +
      '<span class="mx-2 fw-bold text-body" style="min-width: 15px; text-align: center;">' + formatarQtd(i) + '</span>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1 fw-bold" style="font-size: 0.7rem; line-height: 1;" data-ft-action="alterarQuantidade" data-ft-arg="' + escaparHTML(i.id) + '" data-ft-arg2="1">+</button>' +
      '</div><span class="carrinho-nome text-body fw-medium" title="' + escaparHTML(i.nome) + '">' + escaparHTML(i.nome) + '</span>' +
      '<div class="carrinho-pontos"></div><div class="carrinho-valores text-body">' +
      '<small class="text-muted me-1">(' + formatarQtd(i) + ' x R$ ' + i.preco.toFixed(2).replace('.', ',') + ')</small>' +
      '<span class="fw-bold text-success">R$ ' + sub.toFixed(2).replace('.', ',') + '</span>' +
      '<button type="button" class="btn btn-sm text-danger border-0 p-0 ms-2 fw-bold" style="font-size: 0.9rem;" data-ft-action="removerItem" data-ft-arg="' + escaparHTML(i.id) + '">✕</button>' +
      '</div></div></div>';
  }).join('');
  if (spanTotal) spanTotal.innerText = total.toFixed(2).replace('.', ',');
  salvarCarrinhoNoStorage();
}
function alterarQuantidade(id, delta) {
  const item = carrinho.find((i) => String(i.id) === String(id));
  if (!item) return;
  const passo = ehUnidadeKg(item.unidade) ? 0.1 : 1;
  item.qtd = arredondarQtd(item.qtd + Number(delta) * passo);
  if (item.qtd <= 0) removerItem(id);
  else atualizarCarrinho();
}

function removerItem(id) {
  carrinho = carrinho.filter((i) => String(i.id) !== String(id));
  atualizarCarrinho();
}

function cancelarVenda() {
  if (carrinho.length === 0) {
    alert('O carrinho ja esta vazio!');
    return;
  }
  if (confirm('Deseja realmente cancelar a venda atual e esvaziar o carrinho?')) {
    carrinho = new Array();
    atualizarCarrinho();
    atualizarCamposDetalhe(null);
  }
}

function alternarCampoValorRecebido() {
  const forma = document.getElementById('pagFormaPagamento')?.value || 'Dinheiro';
  const grupo = document.getElementById('grupoValorRecebido');
  if (grupo) grupo.classList.toggle('d-none', forma !== 'Dinheiro');
  atualizarCalculoTroco();
}

function atualizarCalculoTroco() {
  const total = calcularTotalCarrinho();
  const inputRec = document.getElementById('pagValorRecebido');
  const trocoEl = document.getElementById('pagTrocoExibir');
  if (!trocoEl) return;
  const recebido = parseFloat(String(inputRec?.value || '').replace(',', '.')) || 0;
  const troco = recebido > total ? (recebido - total) : 0;
  trocoEl.textContent = troco.toFixed(2).replace('.', ',');
}

function finalizarVenda() {
  if (carrinho.length === 0) {
    alert('O carrinho esta vazio!');
    return;
  }
  const total = calcularTotalCarrinho();
  const totalExibir = document.getElementById('pagTotalExibir');
  const inputRec = document.getElementById('pagValorRecebido');
  const formaSel = document.getElementById('pagFormaPagamento');
  if (totalExibir) totalExibir.textContent = total.toFixed(2).replace('.', ',');
  if (formaSel) formaSel.value = 'Dinheiro';
  if (inputRec) inputRec.value = total.toFixed(2).replace('.', ',');
  alternarCampoValorRecebido();

  const modalEl = document.getElementById('modalPagamentoPDV');
  if (modalEl && window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  } else {
    confirmarFinalizacaoVenda();
  }
}

async function confirmarFinalizacaoVenda() {
  if (carrinho.length === 0) return;
  const total = calcularTotalCarrinho();
  const formaPagamento = document.getElementById('pagFormaPagamento')?.value || 'Dinheiro';
  const recebidoBruto = parseFloat(String(document.getElementById('pagValorRecebido')?.value || '').replace(',', '.'));
  const valorRecebido = formaPagamento === 'Dinheiro' && Number.isFinite(recebidoBruto) ? recebidoBruto : total;

  if (formaPagamento === 'Dinheiro' && valorRecebido < total) {
    alert('O valor recebido em dinheiro e menor que o total da venda.');
    return;
  }

  const clienteEl = document.getElementById('pdvClienteNome');
  const payload = {
    uuidVenda: 'pdv-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    clienteId: clienteEl?.dataset.clienteId || null,
    clienteNome: clienteEl?.textContent?.trim() || 'Consumidor Final',
    clienteDoc: clienteEl?.dataset.clienteDoc || '',
    formaPagamento,
    valorTotal: total,
    valorRecebido,
    troco: formaPagamento === 'Dinheiro' ? Math.max(0, Math.round((valorRecebido - total) * 100) / 100) : 0,
    dataVenda: new Date().toISOString(),
    itens: carrinho.map((i) => ({ ...i }))
  };

  let identificadorCupom = 'OFF-' + Date.now().toString().slice(-6);
  let modoGravacao = 'offline_navegador';

  try {
    const resp = await fetch('/api/pdv/vendas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (resp.ok) {
      const resJson = await resp.json();
      statusServidorOnline = resJson.modo === 'mysql';
      modoGravacao = resJson.modo;
      if (resJson.vendaId) {
        identificadorCupom = '#' + String(resJson.vendaId).padStart(6, '0');
      } else {
        pendentesNoHost = Number(resJson.pendentesHost || 1);
        identificadorCupom = 'CONT-' + String(pendentesNoHost).padStart(4, '0');
      }
    } else {
      throw new Error('HTTP ' + resp.status);
    }
  } catch (_) {
    statusServidorOnline = false;
    const fila = obterFilaOffline();
    fila.push({ ...payload, origemOffline: true });
    salvarFilaOffline(fila);
  }

  for (const itemVend of payload.itens) {
    const prod = produtos.find((p) => String(p.id) === String(itemVend.id));
    if (prod && Number.isFinite(Number(prod.estoque))) {
      prod.estoque = Math.max(0, Math.round((Number(prod.estoque) - itemVend.qtd) * 1000) / 1000);
    }
  }
  localStorage.setItem(PRODUTOS_CACHE_KEY, JSON.stringify(produtos));
  renderizarProdutos();
  atualizarBadgeStatusPdv();

  const modalEl = document.getElementById('modalPagamentoPDV');
  if (modalEl && window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
  }

  imprimirCupomTermico(payload, identificadorCupom, modoGravacao);
  carrinho = new Array();
  atualizarCarrinho();
  atualizarCamposDetalhe(null);
}
function imprimirCupomTermico(venda, identificadorCupom, modoGravacao) {
  const areaCupom = document.getElementById('area-impressao-cupom');
  const nomeFantasia = areaCupom?.dataset.nomeFantasia || 'FULLTIME TECHNOLOGY';
  const razaoSocial = areaCupom?.dataset.razaoSocial || '';
  const cnpj = areaCupom?.dataset.cnpj || '';
  const telefone = areaCupom?.dataset.telefone || '';
  const cidadeUf = [areaCupom?.dataset.cidade, areaCupom?.dataset.uf].filter(Boolean).join('/');
  const dataHora = new Date(venda.dataVenda).toLocaleString('pt-BR');

  let htmlCupom = '<div style="text-align: center; font-weight: bold; font-size: 14px;">' + escaparHTML(nomeFantasia.toUpperCase()) + '</div>' +
    (razaoSocial ? '<div style="text-align: center; font-size: 11px;">' + escaparHTML(razaoSocial) + '</div>' : '') +
    (cnpj ? '<div style="text-align: center; font-size: 11px;">CNPJ: ' + escaparHTML(cnpj) + '</div>' : '') +
    ((cidadeUf || telefone) ? '<div style="text-align: center; font-size: 11px;">' + escaparHTML([cidadeUf, telefone].filter(Boolean).join(' - ')) + '</div>' : '') +
    '<div style="text-align: center; font-weight: bold; margin-top: 4px;">CUPOM NAO FISCAL - VENDA ' + escaparHTML(identificadorCupom) + '</div>' +
    (modoGravacao !== 'mysql' ? '<div style="text-align: center; font-size: 10px;">[EMITIDO EM CONTINGENCIA OFFLINE]</div>' : '') +
    '<div class="cupom-tracejado"></div>' +
    '<div>DATA/HORA: ' + dataHora + '</div>' +
    '<div>CLIENTE: ' + escaparHTML(venda.clienteNome) + '</div>' +
    '<div>PAGAMENTO: ' + escaparHTML(venda.formaPagamento) + '</div>' +
    '<div class="cupom-tracejado"></div>';

  venda.itens.forEach((i, idx) => {
    const sub = Math.round(i.preco * i.qtd * 100) / 100;
    htmlCupom += '<div style="margin-bottom: 4px;">' +
      '<div style="font-weight: bold;">' + String(idx + 1).padStart(2, '0') + ' - ' + escaparHTML(i.nome) + '</div>' +
      '<div class="cupom-item-linha" style="padding-left: 12px;">' +
      '<span>' + formatarQtd(i) + ' x R$ ' + i.preco.toFixed(2).replace('.', ',') + '</span>' +
      '<span style="font-weight: bold;">R$ ' + sub.toFixed(2).replace('.', ',') + '</span>' +
      '</div></div>';
  });

  htmlCupom += '<div class="cupom-tracejado"></div>' +
    '<div class="cupom-item-linha" style="font-weight: bold; font-size: 14px;"><span>TOTAL GERAL:</span><span>R$ ' + venda.valorTotal.toFixed(2).replace('.', ',') + '</span></div>' +
    '<div class="cupom-item-linha"><span>VALOR RECEBIDO:</span><span>R$ ' + venda.valorRecebido.toFixed(2).replace('.', ',') + '</span></div>' +
    (venda.troco > 0 ? '<div class="cupom-item-linha" style="font-weight: bold;"><span>TROCO:</span><span>R$ ' + venda.troco.toFixed(2).replace('.', ',') + '</span></div>' : '') +
    '<div class="cupom-tracejado"></div>' +
    '<div style="text-align: center; margin-top: 12px;">OBRIGADO PELA PREFERENCIA!</div>';

  if (areaCupom) areaCupom.innerHTML = htmlCupom;
  window.print();
}

window.adicionarCarrinhoPorID = adicionarCarrinhoPorID;
window.alterarQuantidade = alterarQuantidade;
window.removerItem = removerItem;
window.buscarProduto = buscarProduto;
window.cancelarVenda = cancelarVenda;
window.finalizarVenda = finalizarVenda;
window.confirmarFinalizacaoVenda = confirmarFinalizacaoVenda;
window.sincronizarVendasPendentes = sincronizarVendasPendentes;
window.pdvSelecionarCliente = () => abrirBuscaCliente({ onSelecionar: (c) => { const el = document.getElementById('pdvClienteNome'); if (el) { el.textContent = c.nomeRazao + (c.documentoFormatado ? ' (' + c.documentoFormatado + ')' : ''); el.dataset.clienteId = c.id; el.dataset.clienteDoc = c.documentoFormatado || ''; } } });
window.pdvLimparCliente = () => { const el = document.getElementById('pdvClienteNome'); if (el) { el.textContent = 'Consumidor Final'; el.dataset.clienteId = ''; el.dataset.clienteDoc = ''; } };