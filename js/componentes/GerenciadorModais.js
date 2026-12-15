import { obterElemento } from "../nucleo/utilitarios.js";

export class GerenciadorModais {
  constructor() {
    document.querySelectorAll("[data-fechar-modal]").forEach((btn) => {
      btn.addEventListener("click", () => this.fechar(btn.dataset.fecharModal));
    });
  }

  abrir(idModal) {
    const el = obterElemento(idModal);
    if (el) el.classList.remove("oculto");
  }

  fechar(idModal) {
    const el = obterElemento(idModal);
    if (el) el.classList.add("oculto");
  }
}
