/* =========================================================
  ARQUIVO: public/js/pdv/frenteDeCaixa.js

  INICIALIZACAO DE LAYOUT E FOCO DA FRENTE DE CAIXA (PDV)

  Tecnologias:
- ES6+ JavaScript
- Bootstrap 5.3

  Autor: Felipe Rodrigues - FullTime Technology (2026)
========================================================= */

function ajustarFocoInicialPDV() {
  const inputBusca = document.getElementById('busca');
  if (inputBusca) {
    inputBusca.focus();
  }
}

if (document.readyState === 'loading') {
  window.setTimeout(ajustarFocoInicialPDV, 50);
} else {
  ajustarFocoInicialPDV();
}