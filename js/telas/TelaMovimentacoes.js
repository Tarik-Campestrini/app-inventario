import { escaparHtml, exibirAviso, formatarDataHora, obterElemento } from "../nucleo/utilitarios.js";

export class TelaMovimentacoes {
  constructor({ movimentacaoServico }) {
    this.movimentacaoServico = movimentacaoServico;
    this._temporizador = null;
    obterElemento("busca-movimentacoes").addEventListener("input", () => {
      clearTimeout(this._temporizador);
      this._temporizador = setTimeout(() => this.carregar(), 220);
    });
  }

  async carregar() {
    try {
      const busca = obterElemento("busca-movimentacoes").value;
      const linhas = await this.movimentacaoServico.listarMovimentacoes(busca, 200);
      const container = obterElemento("lista-movimentacoes");
      if (linhas.length === 0) {
        container.innerHTML = `<div class="estado-vazio">Nenhuma movimentação encontrada.</div>`;
        return;
      }
      container.innerHTML = linhas
        .map(
          (m) => `
        <div class="item-historico">
          <div class="item-historico-data">${formatarDataHora(m.criadoEm)} • Por ${escaparHtml(m.usuarioNome || "Sistema")}</div>
          <div><span class="etiqueta-patrimonio" style="font-size:0.85rem;">${escaparHtml(m.patrimonio)}</span> <strong>${escaparHtml(m.equipamentoResumo)}</strong></div>
          <div style="font-size: 0.9rem; margin-top: 4px;">
            Local: <strong>${escaparHtml(m.localAnterior || "—")}</strong> → <strong>${escaparHtml(m.localNovo || "—")}</strong>
          </div>
          ${
            m.responsavelAnterior !== m.responsavelNovo
              ? `<div style="font-size: 0.86rem; color: #334155;">Responsável: ${escaparHtml(m.responsavelAnterior || "—")} → <strong>${escaparHtml(m.responsavelNovo || "—")}</strong></div>`
              : ""
          }
          ${m.motivo ? `<div style="font-size: 0.83rem; color: #64748b; margin-top: 2px;">Motivo: ${escaparHtml(m.motivo)}</div>` : ""}
        </div>
      `
        )
        .join("");
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }
}
