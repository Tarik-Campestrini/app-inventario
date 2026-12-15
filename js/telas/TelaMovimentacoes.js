import { escaparHtml, exibirAviso, formatarDataHora, obterElemento } from "../nucleo/utilitarios.js";

const LOTE_MOV = 60;

export class TelaMovimentacoes {
  constructor({ estado, movimentacaoServico }) {
    this.estado = estado;
    this.movimentacaoServico = movimentacaoServico;
    this._temporizador = null;
    this.limiteAtual = LOTE_MOV;

    obterElemento("busca-movimentacoes").addEventListener("input", () => {
      clearTimeout(this._temporizador);
      this._temporizador = setTimeout(() => {
        this.limiteAtual = LOTE_MOV;
        this.carregar();
      }, 240);
    });

    obterElemento("btn-carregar-mais-movimentacoes").addEventListener("click", () => {
      this.limiteAtual += LOTE_MOV;
      this.carregar();
    });
  }

  async carregar() {
    const regionalId = this.estado.obterRegionalAtivaId();
    if (!regionalId) return;
    try {
      const busca = obterElemento("busca-movimentacoes").value;
      const { itens, total } = await this.movimentacaoServico.listarMovimentacoesPaginado({
        regionalId,
        busca,
        limite: this.limiteAtual,
      });

      const container = obterElemento("lista-movimentacoes");
      const btnMais = obterElemento("btn-carregar-mais-movimentacoes");

      if (itens.length === 0) {
        btnMais.classList.add("oculto");
        container.innerHTML = `<div class="estado-vazio">Nenhuma movimentação encontrada.</div>`;
        return;
      }

      const restantes = total - itens.length;
      btnMais.classList.toggle("oculto", restantes <= 0);
      if (restantes > 0) {
        btnMais.textContent = `Carregar mais (${restantes} restante${restantes > 1 ? "s" : ""})`;
      }

      container.innerHTML = itens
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
