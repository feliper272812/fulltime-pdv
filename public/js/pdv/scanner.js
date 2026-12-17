/* =========================================================
   ARQUIVO: fulltime-pdv/public/js/pdv/scanner.js
   Autor: Felipe Rodrigues - FullTime Technology (2026)
   ========================================================= */
/**
 * =========================================================================
 * ARQUIVO: scanner.js (Versão Híbrida: Câmera + Arquivo Local)
 * GERENCIAMENTO DO SCANNER VIA CÂMERA E UPLOAD DE IMAGEM PARA PDV
 * =========================================================================
 */

let html5QrCodeScanner = null;
const ID_ELEMENTO_LEITOR = "leitor-camera";
const ID_MODAL = "modalScanner";

const CONFIG_FORMATOS = {
    formatsToSupport: [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.QR_CODE
    ]
};

function iniciarCameraScanner() {
    pararScanner();
    html5QrCodeScanner = new Html5Qrcode(ID_ELEMENTO_LEITOR);

    const configCamera = {
        fps: 15,
        qrbox: { width: 300, height: 180 },
        ...CONFIG_FORMATOS
    };

    html5QrCodeScanner.start(
        { facingMode: "environment" },
        configCamera,
        onScanSuccess,
        onScanFailure
    ).catch(() => {
        console.warn("Acesso à câmera negado ou indisponível.");
        const leitorEl = document.getElementById(ID_ELEMENTO_LEITOR);
        if (leitorEl) {
            leitorEl.innerHTML = `
                <div class="alert alert-warning text-center m-1 small" role="alert">
                    <strong>Câmera indisponível neste contexto.</strong><br>
                    <span class="text-dark fw-bold">Por favor, utilize a aba ao lado "Upload de Imagem".</span>
                </div>
            `;
        }
    });
}

function abrirScanner() {
    const modalElement = document.getElementById(ID_MODAL);
    if (!modalElement) return;
    const modalBootstrap = bootstrap.Modal.getOrCreateInstance(modalElement);

    const primeiraAba = document.querySelector('#camera-tab');
    if (primeiraAba) bootstrap.Tab.getOrCreateInstance(primeiraAba).show();

    modalBootstrap.show();
    iniciarCameraScanner();

    if (!modalElement.dataset.ftScannerBound) {
        const abas = modalElement.querySelectorAll('button[data-bs-toggle="tab"]');
        abas.forEach(aba => {
            aba.addEventListener('shown.bs.tab', (event) => {
                if (event.target.id !== 'camera-tab') {
                    pararScanner();
                } else {
                    iniciarCameraScanner();
                }
            });
        });

        const inputArquivo = document.getElementById("leitor-arquivo-input");
        if (inputArquivo) {
            inputArquivo.addEventListener("change", processarArquivoImagem);
        }

        modalElement.dataset.ftScannerBound = '1';
    }

    const inputArquivo = document.getElementById("leitor-arquivo-input");
    if (inputArquivo) inputArquivo.value = "";

    modalElement.addEventListener('hidden.bs.modal', pararScanner, { once: true });
}

function processarArquivoImagem(e) {
    const arquivo = e.target.files[0];
    const feedback = document.getElementById("feedback-arquivo");
    if (!arquivo) return;

    feedback.className = "small text-primary mt-2";
    feedback.innerText = "Analisando imagem local...";

    const html5QrCodeLocal = new Html5Qrcode(ID_ELEMENTO_LEITOR);

    html5QrCodeLocal.scanFile(arquivo, CONFIG_FORMATOS, true)
        .then(decodedText => {
            feedback.className = "small text-success mt-2";
            feedback.innerText = "Código detectado com sucesso!";
            onScanSuccess(decodedText);
        })
        .catch(err => {
            console.error("Falha na leitura do arquivo:", err);
            feedback.className = "small text-danger mt-2";
            feedback.innerText = "Não foi possível ler um código válido nesta imagem. Tente outra foto mais nítida.";
        });
}

function onScanSuccess(decodedText) {
    const inputBusca = document.getElementById("busca");
    if (inputBusca) {
        inputBusca.value = decodedText;

        const modalElement = document.getElementById(ID_MODAL);
        const modalBootstrap = modalElement ? bootstrap.Modal.getInstance(modalElement) : null;
        if (modalBootstrap) modalBootstrap.hide();

        if (typeof processarCodigoBarras === "function") {
            processarCodigoBarras();
        }
    }
}

function onScanFailure(_error) {}

function pararScanner() {
    if (html5QrCodeScanner && html5QrCodeScanner.isScanning) {
        html5QrCodeScanner.stop().then(() => {
            html5QrCodeScanner.clear();
        }).catch(err => {
            console.error("Erro ao finalizar câmera:", err);
        });
    }
}