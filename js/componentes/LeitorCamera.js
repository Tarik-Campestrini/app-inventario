import { exibirAviso, obterElemento, tocarSomLeitura } from "../nucleo/utilitarios.js";

const OPCOES_ZXING_RAPIDO = {
  formats: ["Code128", "Code39", "Code93", "ITF", "QRCode", "DataMatrix"],
  tryHarder: true,
  tryRotate: false,
  tryInvert: false,
  tryDownscale: false,
  minLineCount: 2,
  maxNumberOfSymbols: 1,
};

const OPCOES_ZXING_COMPLETO = {
  formats: [
    "Code128",
    "Code39",
    "Code93",
    "Codabar",
    "EAN-13",
    "EAN-8",
    "ITF",
    "UPC-A",
    "UPC-E",
    "QRCode",
    "DataMatrix",
    "PDF417",
    "Aztec",
  ],
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
  tryDownscale: true,
  minLineCount: 2,
  maxNumberOfSymbols: 1,
};

/**
 * Leitor unificado de Código de Barras (1D) e QR Code (2D).
 * Combina BarcodeDetector nativo (hardware) + ZXing-C++ WebAssembly local.
 */
export class LeitorCamera {
  constructor(modais) {
    this.modais = modais;
    this.fluxo = null;
    this.trilhaVideo = null;
    this.temporizador = null;
    this.tokenSessao = 0;
    this.aoLerCallback = null;
    this.lanternaLigada = false;
    this.camerasDisponiveis = [];
    this.indiceCamera = 0;
    this.detectorNativo = null;
    this.contadorCiclos = 0;

    this.canvas = document.createElement("canvas");
    this.contextoCanvas = this.canvas.getContext("2d", { willReadFrequently: true });

    this._configurarZxingLocal();
    this._vincularEventos();
  }

  _configurarZxingLocal() {
    if (typeof window.ZXingWASM !== "undefined" && window.ZXingWASM.prepareZXingModule) {
      window.ZXingWASM.prepareZXingModule({
        overrides: {
          locateFile: (caminho) =>
            caminho.endsWith(".wasm") ? "./vendor/zxing_reader.wasm" : caminho,
        },
      });
    }
  }

  _vincularEventos() {
    obterElemento("btn-fechar-leitor").addEventListener("click", () => this.fechar());

    obterElemento("modal-leitor").addEventListener("click", (e) => {
      if (e.target === obterElemento("modal-leitor")) this.fechar();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !obterElemento("modal-leitor").classList.contains("oculto")) {
        this.fechar();
      }
    });

    obterElemento("btn-trocar-camera").addEventListener("click", async () => {
      if (this.camerasDisponiveis.length < 2) return;
      this.indiceCamera = (this.indiceCamera + 1) % this.camerasDisponiveis.length;
      await this._iniciarComCamera(this.camerasDisponiveis[this.indiceCamera].deviceId);
    });

    obterElemento("leitor-zoom-slider").addEventListener("input", async (e) => {
      const valor = Number(e.target.value);
      obterElemento("leitor-zoom-valor").textContent = `${valor.toFixed(1)}x`;
      if (!this.trilhaVideo) return;
      try {
        await this.trilhaVideo.applyConstraints({ advanced: [{ zoom: valor }] });
      } catch {}
    });

    obterElemento("btn-lanterna").addEventListener("click", async () => {
      if (!this.trilhaVideo) return;
      try {
        this.lanternaLigada = !this.lanternaLigada;
        await this.trilhaVideo.applyConstraints({ advanced: [{ torch: this.lanternaLigada }] });
        obterElemento("btn-lanterna").textContent = this.lanternaLigada
          ? "Desligar Lanterna"
          : "Ligar Lanterna";
      } catch {
        this.lanternaLigada = false;
        exibirAviso("Lanterna não suportada neste dispositivo.", "alerta");
      }
    });

    obterElemento("leitor-arquivo-foto").addEventListener("change", async (e) => {
      const arquivo = e.target.files && e.target.files[0];
      if (!arquivo) return;
      obterElemento("leitor-erro").classList.add("oculto");
      obterElemento("leitor-status").textContent = "Analisando foto...";
      try {
        if (!window.ZXingWASM || !window.ZXingWASM.readBarcodes) {
          throw new Error("Motor ZXing-WASM indisponível");
        }
        const resultados = await window.ZXingWASM.readBarcodes(arquivo, OPCOES_ZXING_COMPLETO);
        if (resultados && resultados.length > 0 && resultados[0].text) {
          this._concluirLeitura(resultados[0].text, resultados[0].format || "Foto");
          return;
        }
        obterElemento("leitor-erro").textContent =
          "Não foi possível ler nenhum código de barras ou QR Code nessa foto. Tente uma imagem mais próxima e nítida.";
        obterElemento("leitor-erro").classList.remove("oculto");
        obterElemento("leitor-status").textContent = "Aponte para o código de barras (1D) ou QR Code...";
      } catch {
        obterElemento("leitor-erro").textContent =
          "Erro ao processar a foto. Tente novamente com mais luz ou digite o código manualmente.";
        obterElemento("leitor-erro").classList.remove("oculto");
        obterElemento("leitor-status").textContent = "";
      }
    });

    obterElemento("form-leitor-manual").addEventListener("submit", (e) => {
      e.preventDefault();
      const codigo = obterElemento("leitor-codigo-manual").value.trim();
      if (!codigo) return;
      this._concluirLeitura(codigo, "");
    });
  }

  async _inicializarDetectorNativo() {
    if (this.detectorNativo !== null) return this.detectorNativo;
    if (typeof window.BarcodeDetector === "undefined") {
      this.detectorNativo = false;
      return false;
    }
    try {
      const desejados = [
        "code_128",
        "code_39",
        "code_93",
        "codabar",
        "ean_13",
        "ean_8",
        "itf",
        "upc_a",
        "upc_e",
        "qr_code",
        "data_matrix",
        "pdf417",
        "aztec",
      ];
      const suportados =
        typeof window.BarcodeDetector.getSupportedFormats === "function"
          ? await window.BarcodeDetector.getSupportedFormats()
          : desejados;
      const formatos = desejados.filter((f) => suportados.includes(f));
      if (formatos.length > 0) {
        this.detectorNativo = new window.BarcodeDetector({ formats: formatos });
        return this.detectorNativo;
      }
    } catch {}
    this.detectorNativo = false;
    return false;
  }

  parar() {
    this.tokenSessao += 1;
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
    this.lanternaLigada = false;
    obterElemento("btn-lanterna").classList.add("oculto");
    obterElemento("btn-trocar-camera").classList.add("oculto");
    obterElemento("leitor-zoom-linha").classList.add("oculto");

    const video = obterElemento("leitor-video");
    if (video) {
      try {
        video.pause();
      } catch {}
      video.srcObject = null;
    }
    if (this.fluxo) {
      this.fluxo.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      this.fluxo = null;
      this.trilhaVideo = null;
    }
  }

  fechar() {
    this.parar();
    obterElemento("leitor-codigo-manual").value = "";
    obterElemento("leitor-arquivo-foto").value = "";
    this.modais.fechar("modal-leitor");
  }

  _concluirLeitura(textoBruto, formato) {
    const limpo = String(textoBruto || "").trim();
    if (!limpo) return;
    tocarSomLeitura();
    const callback = this.aoLerCallback;
    this.fechar();
    if (formato) {
      exibirAviso(`Lido (${formato}): ${limpo}`, "sucesso");
    }
    if (callback) callback(limpo);
  }

  async _solicitarFluxoCamera(deviceId = null) {
    const tentativas = deviceId
      ? [
          { video: { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
          { video: { deviceId: { exact: deviceId } }, audio: false },
        ]
      : [
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
          { video: { facingMode: "environment" }, audio: false },
          { video: true, audio: false },
        ];
    let ultimoErro = null;
    for (const restricoes of tentativas) {
      try {
        return await navigator.mediaDevices.getUserMedia(restricoes);
      } catch (err) {
        ultimoErro = err;
      }
    }
    throw ultimoErro || new Error("Câmera indisponível");
  }

  async _detectarQuadro(video, detectorNativo) {
    if (detectorNativo) {
      try {
        const encontrados = await detectorNativo.detect(video);
        if (encontrados && encontrados.length > 0 && encontrados[0].rawValue) {
          return { texto: encontrados[0].rawValue, formato: encontrados[0].format || "Código" };
        }
      } catch {}
    }

    if (!window.ZXingWASM || !window.ZXingWASM.readBarcodes) return null;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;

    this.contadorCiclos += 1;
    const modoCompleto = this.contadorCiclos % 3 === 0;

    if (!modoCompleto) {
      // Faixa central em resolução nativa 1:1 — foco máximo em códigos finos de nº de série
      const largura = Math.min(vw, 1440);
      const altura = Math.min(Math.floor(vh * 0.45), 520);
      const sx = Math.floor((vw - largura) / 2);
      const sy = Math.floor((vh - altura) / 2);
      this.canvas.width = largura;
      this.canvas.height = altura;
      this.contextoCanvas.drawImage(video, sx, sy, largura, altura, 0, 0, largura, altura);
    } else {
      const escala = vw > 1280 ? 1280 / vw : 1;
      this.canvas.width = Math.round(vw * escala);
      this.canvas.height = Math.round(vh * escala);
      this.contextoCanvas.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
    }

    const dadosImagem = this.contextoCanvas.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const opcoes = modoCompleto ? OPCOES_ZXING_COMPLETO : OPCOES_ZXING_RAPIDO;
    const resultados = await window.ZXingWASM.readBarcodes(dadosImagem, opcoes);
    if (resultados && resultados.length > 0 && resultados[0].text) {
      return { texto: resultados[0].text, formato: resultados[0].format || "Código" };
    }
    return null;
  }

  async _iniciarComCamera(deviceId = null) {
    this.parar();
    const token = this.tokenSessao;
    obterElemento("leitor-erro").classList.add("oculto");
    obterElemento("leitor-status").textContent = "Iniciando câmera...";

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      obterElemento("leitor-erro").textContent =
        "Este navegador não liberou acesso à câmera (verifique se está em HTTPS). Use 'Ler de uma Foto' ou digite o código abaixo.";
      obterElemento("leitor-erro").classList.remove("oculto");
      obterElemento("leitor-status").textContent = "";
      return;
    }

    try {
      const fluxo = await this._solicitarFluxoCamera(deviceId);
      if (token !== this.tokenSessao) {
        fluxo.getTracks().forEach((t) => t.stop());
        return;
      }

      this.fluxo = fluxo;
      const trilha = fluxo.getVideoTracks()[0] || null;
      this.trilhaVideo = trilha;

      const video = obterElemento("leitor-video");
      video.srcObject = fluxo;
      await video.play();

      if (token !== this.tokenSessao) {
        this.parar();
        return;
      }

      if (trilha && typeof trilha.getCapabilities === "function") {
        try {
          const caps = trilha.getCapabilities();
          if (caps.focusMode && caps.focusMode.includes("continuous")) {
            trilha.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
          }
          if (caps.torch) {
            obterElemento("btn-lanterna").classList.remove("oculto");
            obterElemento("btn-lanterna").textContent = "Ligar Lanterna";
          }
          if (caps.zoom && caps.zoom.max > caps.zoom.min) {
            const slider = obterElemento("leitor-zoom-slider");
            const maxZ = Math.min(caps.zoom.max, 4);
            slider.min = String(caps.zoom.min);
            slider.max = String(maxZ);
            slider.step = String(caps.zoom.step || 0.1);
            const atualZ = (trilha.getSettings && trilha.getSettings().zoom) || caps.zoom.min;
            slider.value = String(atualZ);
            obterElemento("leitor-zoom-valor").textContent = `${Number(atualZ).toFixed(1)}x`;
            obterElemento("leitor-zoom-linha").classList.remove("oculto");
          }
        } catch {}
      }

      try {
        const dispositivos = await navigator.mediaDevices.enumerateDevices();
        const cameras = dispositivos.filter((d) => d.kind === "videoinput");
        if (cameras.length > 1) {
          this.camerasDisponiveis = cameras;
          const idAtivo = trilha && trilha.getSettings ? trilha.getSettings().deviceId : null;
          const idx = cameras.findIndex((c) => c.deviceId === idAtivo);
          this.indiceCamera = idx >= 0 ? idx : 0;
          obterElemento("btn-trocar-camera").classList.remove("oculto");
        }
      } catch {}

      const detectorNativo = await this._inicializarDetectorNativo();
      if (token !== this.tokenSessao) return;

      obterElemento("leitor-status").textContent = "Aponte para o código de barras (1D) ou QR Code...";
      this.contadorCiclos = 0;

      const ciclo = async () => {
        if (token !== this.tokenSessao) return;
        try {
          if (video.readyState >= 2) {
            const resultado = await this._detectarQuadro(video, detectorNativo);
            if (token !== this.tokenSessao) return;
            if (resultado && resultado.texto) {
              this._concluirLeitura(resultado.texto, resultado.formato);
              return;
            }
          }
        } catch {}
        if (token === this.tokenSessao) {
          this.temporizador = setTimeout(ciclo, 80);
        }
      };

      this.temporizador = setTimeout(ciclo, 150);
    } catch (err) {
      if (token !== this.tokenSessao) return;
      const msg = String((err && err.message) || err || "");
      obterElemento("leitor-erro").textContent =
        "Não foi possível abrir a câmera (" +
        (msg.slice(0, 120) || "permissão negada ou sem câmera") +
        "). Use 'Ler de uma Foto' ou digite o código abaixo.";
      obterElemento("leitor-erro").classList.remove("oculto");
      obterElemento("leitor-status").textContent = "";
    }
  }

  async abrir(titulo, aoLer) {
    this.aoLerCallback = aoLer;
    obterElemento("leitor-titulo").textContent = titulo || "Ler Código de Barras / QR Code";
    obterElemento("leitor-erro").classList.add("oculto");
    obterElemento("leitor-codigo-manual").value = "";
    obterElemento("leitor-arquivo-foto").value = "";
    this.modais.abrir("modal-leitor");

    const contextoSeguro =
      window.isSecureContext || location.hostname === "localhost" || location.hostname === "127.0.0.1";
    obterElemento("leitor-aviso-https").classList.toggle("oculto", contextoSeguro);

    await this._iniciarComCamera(null);
  }
}
