import {
  escaparHtml,
  exibirAviso,
  formatarDataHora,
  obterElemento,
  seloStatusConferencia,
} from "../nucleo/utilitarios.js";
import {
  ehTipoComputador,
  formatarRotuloTipoFiltro,
  serializarFiltrosTipo,
} from "../modelos/SessaoConferencia.js";

const LOTE_EXIBICAO = 50;

export class TelaConferencia {
  constructor({ estado, conferenciaServico, planilhaServico, leitorCamera, modais, telaVerificacao, aoAtualizarGeral }) {
    this.estado = estado;
    this.conferenciaServico = conferenciaServico;
    this.planilhaServico = planilhaServico;
    this.leitorCamera = leitorCamera;
    this.modais = modais;
    this.telaVerificacao = telaVerificacao;
    this.aoAtualizarGeral = aoAtualizarGeral;
    this.limiteVisivel = LOTE_EXIBICAO;
    this.tiposSelecionadosModal = new Set();
    this._vincularEventos();
  }

  _renderizarOpcoesTipoModal() {
    const container = obterElemento("conf-tipos-opcoes");
    const resumo = obterElemento("conf-tipos-resumo");
    const todosAtivo = this.tiposSelecionadosModal.size === 0;

    const opcoes = [
      { valor: "", rotulo: "Todos os equipamentos" },
      { valor: "__COMPUTADORES__", rotulo: "Computadores (Desktop + Notebook + Mini PC)" },
      ...(this.estado.tipos || []).map((t) => ({ valor: t, rotulo: t })),
    ];

    container.innerHTML = opcoes
      .map((op) => {
        const selecionado = op.valor === "" ? todosAtivo : this.tiposSelecionadosModal.has(op.valor);
        return `
          <button
            type="button"
            class="chip-opcao ${selecionado ? "selecionado" : ""}"
            data-conf-tipo-valor="${escaparHtml(op.valor)}"
            aria-pressed="${selecionado ? "true" : "false"}"
          >
            <span class="chip-marca">✓</span>
            <span>${escaparHtml(op.rotulo)}</span>
          </button>
        `;
      })
      .join("");

    const rotulo = formatarRotuloTipoFiltro(Array.from(this.tiposSelecionadosModal));
    resumo.innerHTML = `Selecionado: <strong>${escaparHtml(rotulo)}</strong>`;
  }

  _alternarTipoModal(valor) {
    if (!valor) {
      this.tiposSelecionadosModal.clear();
      this._renderizarOpcoesTipoModal();
      return;
    }

    if (this.tiposSelecionadosModal.has(valor)) {
      this.tiposSelecionadosModal.delete(valor);
    } else {
      if (valor === "__COMPUTADORES__") {
        // Remove subtipos individuais já cobertos pelo grupo Computadores
        for (const item of Array.from(this.tiposSelecionadosModal)) {
          if (ehTipoComputador(item)) {
            this.tiposSelecionadosModal.delete(item);
          }
        }
      } else if (ehTipoComputador(valor)) {
        // Se escolheu um subtipo específico (ex.: só Notebook), desmarca o grupo geral Computadores
        this.tiposSelecionadosModal.delete("__COMPUTADORES__");
      }
      this.tiposSelecionadosModal.add(valor);
    }

    this._renderizarOpcoesTipoModal();
  }

  _vincularEventos() {
    obterElemento("conf-tipos-opcoes").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-conf-tipo-valor]");
      if (btn) {
        this._alternarTipoModal(btn.dataset.confTipoValor || "");
      }
    });

    obterElemento("btn-nova-conferencia").addEventListener("click", () => {
      obterElemento("conf-nome").value = "";
      this.tiposSelecionadosModal.clear();
      this._renderizarOpcoesTipoModal();
      const selLocal = obterElemento("conf-local");
      selLocal.innerHTML =
        `<option value="">Todos os locais da regional</option>` +
        (this.estado.localizacoes || [])
          .map((l) => `<option value="${escaparHtml(l)}">${escaparHtml(l)}</option>`)
          .join("");
      selLocal.value = "";
      obterElemento("conf-obs").value = "";
      obterElemento("conf-zerar-status").checked = false;
      this.modais.abrir("modal-conferencia");
    });

    obterElemento("form-nova-conferencia").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const regionalId = this.estado.obterRegionalAtivaId();
        const tipoFiltro = serializarFiltrosTipo(Array.from(this.tiposSelecionadosModal));
        const localFiltro = obterElemento("conf-local").value;
        const zerarStatus = obterElemento("conf-zerar-status").checked;

        if (zerarStatus) {
          await this.conferenciaServico.zerarStatusConferenciaPorEscopo({
            regionalId,
            localFiltro,
            tipoFiltro,
          });
        }

        const criada = await this.conferenciaServico.criarSessao(
          {
            nome: obterElemento("conf-nome").value,
            tipoFiltro,
            localFiltro,
            observacoes: obterElemento("conf-obs").value,
          },
          this.estado.usuarioAtual.id,
          regionalId
        );
        this.modais.fechar("modal-conferencia");
        obterElemento("conf-nome").value = "";
        this.tiposSelecionadosModal.clear();
        this._renderizarOpcoesTipoModal();
        obterElemento("conf-local").value = "";
        obterElemento("conf-obs").value = "";
        obterElemento("conf-zerar-status").checked = false;
        exibirAviso(
          zerarStatus
            ? "Sessão iniciada com status anterior dos equipamentos zerado!"
            : "Sessão de conferência iniciada!",
          "sucesso"
        );
        if (zerarStatus && this.aoAtualizarGeral) this.aoAtualizarGeral();
        await this.abrirDetalhe(criada.id);
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    obterElemento("lista-conferencias").addEventListener("click", (e) => {
      const cartao = e.target.closest("[data-sessao-id]");
      if (cartao) this.abrirDetalhe(Number(cartao.dataset.sessaoId));
    });

    obterElemento("btn-voltar-conferencias").addEventListener("click", () => {
      obterElemento("conferencia-item-ativo").innerHTML = "";
      obterElemento("input-conferencia-manual").value = "";
      this.carregarSessoes();
    });

    obterElemento("btn-escanear-conferencia").addEventListener("click", () => {
      this.leitorCamera.abrir("Conferência — Ler Patrimônio ou Nº de Série", (codigo) => {
        obterElemento("input-conferencia-manual").value = "";
        this.consultarItemNaSessao(codigo);
      });
    });

    obterElemento("form-conferencia-manual").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = obterElemento("input-conferencia-manual");
      const codigo = input.value.trim();
      input.value = "";
      if (codigo) {
        this.consultarItemNaSessao(codigo);
      }
    });

    obterElemento("sub-abas-conferencia").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-subaba]");
      if (btn) {
        this.estado.subAbaConferencia = btn.dataset.subaba;
        this.limiteVisivel = LOTE_EXIBICAO;
        this._renderizarSubAba();
      }
    });

    obterElemento("filtro-itens-conferencia").addEventListener("input", () => {
      this.limiteVisivel = LOTE_EXIBICAO;
      this._renderizarSubAba();
    });

    obterElemento("btn-carregar-mais-conferencia").addEventListener("click", () => {
      this.limiteVisivel += LOTE_EXIBICAO;
      this._renderizarSubAba();
    });

    obterElemento("lista-itens-conferencia").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-conferir-patrimonio]");
      if (btn) {
        this.consultarItemNaSessao(btn.dataset.conferirPatrimonio);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    obterElemento("btn-exportar-conferencia").addEventListener("click", () => {
      this.abrirModalExportacao(false);
    });

    obterElemento("btn-exportar-conf-csv").addEventListener("click", () => {
      if (!this.estado.detalheConferenciaAtiva) return;
      try {
        const tipo = obterElemento("exp-conf-tipo").value;
        const statusConferencia = obterElemento("exp-conf-status").value;
        const qtd = this.planilhaServico.exportarRelatorioConferenciaCsv(this.estado.detalheConferenciaAtiva, {
          tipo,
          statusConferencia,
        });
        exibirAviso(`CSV gerado com ${qtd} equipamento(s)!`, "sucesso");
      } catch (err) {
        exibirAviso(err.message, "alerta");
      }
    });

    obterElemento("btn-exportar-conf-xlsx").addEventListener("click", () => {
      if (!this.estado.detalheConferenciaAtiva) return;
      try {
        const tipo = obterElemento("exp-conf-tipo").value;
        const statusConferencia = obterElemento("exp-conf-status").value;
        const nomeRegional = (this.estado.regionalAtiva && this.estado.regionalAtiva.nome) || "";
        const qtd = this.planilhaServico.exportarRelatorioConferenciaExcel(this.estado.detalheConferenciaAtiva, {
          nomeRegional,
          tipo,
          statusConferencia,
        });
        exibirAviso(`Excel gerado com ${qtd} equipamento(s)!`, "sucesso");
      } catch (err) {
        exibirAviso(err.message, "alerta");
      }
    });

    obterElemento("btn-alternar-status-conferencia").addEventListener("click", async () => {
      if (!this.estado.detalheConferenciaAtiva) return;
      const aberta = this.estado.detalheConferenciaAtiva.sessao.estaAberta;
      const novoStatus = aberta ? "concluida" : "aberta";
      try {
        await this.conferenciaServico.alterarStatusSessao(this.estado.sessaoConferenciaAtivaId, novoStatus);
        await this.abrirDetalhe(this.estado.sessaoConferenciaAtivaId);
        if (aberta) {
          exibirAviso("Conferência concluída! Escolha o relatório para baixar.", "sucesso");
          this.abrirModalExportacao(true);
        } else {
          exibirAviso("Conferência reaberta!", "sucesso");
        }
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    obterElemento("btn-excluir-conferencia").addEventListener("click", async () => {
      if (!this.estado.detalheConferenciaAtiva) return;
      const s = this.estado.detalheConferenciaAtiva.sessao;
      await this.confirmarExclusaoSessao(s.id, s.nome);
    });
  }

  abrirModalExportacao(aoConcluir = false) {
    const detalhe = this.estado.detalheConferenciaAtiva;
    if (!detalhe) return;

    const esperados = detalhe.esperados || [];
    const contagemPorTipo = new Map();
    let qtdComputadores = 0;

    for (const eq of esperados) {
      const tp = String(eq.tipo || "").trim() || "Outro";
      contagemPorTipo.set(tp, (contagemPorTipo.get(tp) || 0) + 1);
      if (ehTipoComputador(tp)) qtdComputadores += 1;
    }

    const tiposOrdenados = Array.from(contagemPorTipo.keys()).sort((a, b) =>
      a.localeCompare(b, "pt-BR", { sensitivity: "base" })
    );

    const selTipo = obterElemento("exp-conf-tipo");
    let opcoes = `<option value="">Todos os equipamentos desta conferência (${esperados.length})</option>`;
    if (qtdComputadores > 0) {
      opcoes += `<option value="__COMPUTADORES__">Computadores — Desktop + Notebook + Mini PC (${qtdComputadores})</option>`;
    }
    opcoes += tiposOrdenados
      .map((t) => `<option value="${escaparHtml(t)}">${escaparHtml(t)} (${contagemPorTipo.get(t)})</option>`)
      .join("");
    selTipo.innerHTML = opcoes;
    selTipo.value = "";

    obterElemento("exp-conf-status").value = "";
    obterElemento("exp-conf-subtitulo").textContent = detalhe.sessao.nome || `Conferência #${detalhe.sessao.id}`;
    obterElemento("exp-conf-aviso-concluida").classList.toggle("oculto", !aoConcluir);
    this.modais.abrir("modal-exportar-conferencia");
  }

  async confirmarExclusaoSessao(sessaoId, nomeSessao = "") {
    if (!this.estado.ehAdministrador()) {
      exibirAviso("Apenas administradores podem excluir uma conferência.", "alerta");
      return;
    }
    const rotulo = nomeSessao ? `"${nomeSessao}"` : `#${sessaoId}`;
    if (!confirm(`Tem certeza que deseja excluir a conferência ${rotulo}?\nOs registros vinculados a esta sessão serão removidos.`)) {
      return;
    }
    try {
      await this.conferenciaServico.excluirSessao(sessaoId);
      obterElemento("conferencia-item-ativo").innerHTML = "";
      this.estado.sessaoConferenciaAtivaId = null;
      this.estado.detalheConferenciaAtiva = null;
      exibirAviso("Conferência excluída e contadores atualizados!", "sucesso");
      if (this.aoAtualizarGeral) this.aoAtualizarGeral();
      await this.carregarSessoes();
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  consultarItemNaSessao(codigo) {
    this.telaVerificacao.consultarECarregarCartao(
      codigo,
      "conferencia-item-ativo",
      this.estado.sessaoConferenciaAtivaId,
      (id) => this.abrirDetalhe(id)
    );
  }

  async carregarSessoes() {
    obterElemento("visao-detalhe-conferencia").classList.add("oculto");
    obterElemento("visao-lista-conferencias").classList.remove("oculto");
    this.estado.sessaoConferenciaAtivaId = null;
    this.estado.salvarNavegacao("conferencia", null);

    const regionalId = this.estado.obterRegionalAtivaId();
    if (!regionalId) return;

    try {
      const sessoes = await this.conferenciaServico.listarSessoes(regionalId);
      const lista = obterElemento("lista-conferencias");
      if (sessoes.length === 0) {
        lista.innerHTML = `<div class="estado-vazio">Nenhuma sessão de conferência criada ainda. Clique em "+ Nova Conferência" para começar.</div>`;
        return;
      }
      lista.innerHTML = sessoes
        .map(
          (s) => `
        <div class="item-equipamento" data-sessao-id="${s.id}">
          <div class="item-equipamento-topo">
            <div class="item-equipamento-titulo">${escaparHtml(s.nome)}</div>
            <span class="selo ${s.estaAberta ? "selo-info" : "selo-ok"}">${s.estaAberta ? "Em andamento" : "Concluída"}</span>
          </div>
          <div class="item-equipamento-meta">
            <span><strong>Tipo:</strong> ${escaparHtml(s.rotuloTipoFiltro)}</span>
            <span><strong>Local:</strong> ${escaparHtml(s.localFiltro || "Todos os locais")}</span>
            <span><strong>Criada:</strong> ${formatarDataHora(s.criadoEm)}</span>
            ${s.concluidaEm ? `<span><strong>Concluída:</strong> ${formatarDataHora(s.concluidaEm)}</span>` : ""}
          </div>
          <div class="barra-progresso"><div class="barra-progresso-preenchimento" style="width:${s.percentualLarguraBarra}%"></div></div>
          <div class="item-equipamento-meta">
            <span><strong>${s.percentualFormatado}</strong> (${s.totalConferido} conferidos / ${s.totalEsperado} esperados)</span>
            <span style="color:#15803d;">OK: ${s.totalOk}</span>
            <span style="color:#b91c1c;">Divergentes: ${s.totalDivergente}</span>
            <span style="color:#b45309;">Pendentes: ${s.totalPendente}</span>
          </div>
        </div>
      `
        )
        .join("");
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  async abrirDetalhe(sessaoId) {
    this.estado.sessaoConferenciaAtivaId = sessaoId;
    this.estado.salvarNavegacao("conferencia", sessaoId);
    this.limiteVisivel = LOTE_EXIBICAO;
    obterElemento("filtro-itens-conferencia").value = "";
    obterElemento("input-conferencia-manual").value = "";
    obterElemento("visao-lista-conferencias").classList.add("oculto");
    obterElemento("visao-detalhe-conferencia").classList.remove("oculto");

    try {
      const detalhe = await this.conferenciaServico.obterDetalheSessao(
        sessaoId,
        this.estado.obterRegionalAtivaId()
      );
      this.estado.detalheConferenciaAtiva = detalhe;
      const s = detalhe.sessao;

      obterElemento("cabecalho-detalhe-conferencia").innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <h2>${escaparHtml(s.nome)}</h2>
          <span class="selo ${s.estaAberta ? "selo-info" : "selo-ok"}">${s.estaAberta ? "Em andamento" : "Concluída"}</span>
        </div>
        <p style="font-size: 0.86rem; color: #64748b; margin-top: 4px;">
          Tipo: <strong>${escaparHtml(s.rotuloTipoFiltro)}</strong> • Local: <strong>${escaparHtml(s.localFiltro || "Todos os locais")}</strong> • Criada por ${escaparHtml(s.criadoPorNome || "—")} em ${formatarDataHora(s.criadoEm)}${s.concluidaEm ? ` • Concluída em ${formatarDataHora(s.concluidaEm)}` : ""}
        </p>
        <div class="barra-progresso" style="margin-top: 10px;"><div class="barra-progresso-preenchimento" style="width:${s.percentualLarguraBarra}%"></div></div>
        <div class="item-equipamento-meta">
          <span><strong>${s.percentualFormatado}</strong> concluído</span>
          <span>Esperados: <strong>${s.totalEsperado}</strong></span>
          <span style="color:#15803d;">OK: <strong>${s.totalOk}</strong></span>
          <span style="color:#b91c1c;">Divergentes: <strong>${s.totalDivergente}</strong></span>
          <span style="color:#b45309;">Pendentes: <strong>${s.totalPendente}</strong></span>
        </div>
      `;

      obterElemento("btn-alternar-status-conferencia").textContent = s.estaAberta
        ? "Concluir Conferência"
        : "Reabrir";
      obterElemento("btn-excluir-conferencia").classList.toggle("oculto", !this.estado.ehAdministrador());
      obterElemento("controles-leitura-conferencia").classList.toggle("oculto", !s.estaAberta);

      obterElemento("cont-conf-pend").textContent = detalhe.pendentes.length;
      obterElemento("cont-conf-ok").textContent = detalhe.conferidos.length;
      obterElemento("cont-conf-div").textContent = detalhe.divergentes.length;
      this._renderizarSubAba();
    } catch (err) {
      this.estado.sessaoConferenciaAtivaId = null;
      this.estado.salvarNavegacao("conferencia", null);
      exibirAviso(err.message, "erro");
      await this.carregarSessoes();
    }
  }

  _renderizarSubAba() {
    const detalhe = this.estado.detalheConferenciaAtiva;
    if (!detalhe) return;
    const sub = this.estado.subAbaConferencia;
    const termo = obterElemento("filtro-itens-conferencia").value.trim().toLowerCase();
    const btnMais = obterElemento("btn-carregar-mais-conferencia");

    document.querySelectorAll("#sub-abas-conferencia button").forEach((b) => {
      b.classList.toggle("ativo", b.dataset.subaba === sub);
    });

    const lista = obterElemento("lista-itens-conferencia");
    const aberta = detalhe.sessao.estaAberta;

    if (sub === "pendentes") {
      const filtrados = termo
        ? detalhe.pendentes.filter((eq) =>
            [eq.patrimonio, eq.numeroSerie, eq.resumo, eq.localizacao, eq.responsavel]
              .join(" ")
              .toLowerCase()
              .includes(termo)
          )
        : detalhe.pendentes;

      if (filtrados.length === 0) {
        btnMais.classList.add("oculto");
        lista.innerHTML = `<div class="estado-vazio">${
          termo ? "Nenhum item pendente encontrado para essa busca." : "Todos os equipamentos esperados já foram conferidos!"
        }</div>`;
        return;
      }

      const fatia = filtrados.slice(0, this.limiteVisivel);
      const restantes = filtrados.length - fatia.length;
      btnMais.classList.toggle("oculto", restantes <= 0);
      if (restantes > 0) {
        btnMais.textContent = `Carregar mais (${restantes} restante${restantes > 1 ? "s" : ""})`;
      }

      lista.innerHTML = fatia
        .map(
          (eq) => `
        <div class="item-equipamento">
          <div class="item-equipamento-topo">
            <div>
              <span class="etiqueta-patrimonio" style="font-size:0.88rem;">${escaparHtml(eq.patrimonio)}</span>
              <strong style="margin-left: 6px;">${escaparHtml(eq.resumo)}</strong>
            </div>
            <span class="selo selo-alerta">Pendente</span>
          </div>
          <div class="item-equipamento-meta">
            <span><strong>Nº Série:</strong> <span class="mono">${escaparHtml(eq.numeroSerie || "—")}</span></span>
            <span><strong>Local:</strong> ${escaparHtml(eq.localizacao || "—")}</span>
            <span><strong>Resp.:</strong> ${escaparHtml(eq.responsavel || "—")}</span>
          </div>
          ${aberta ? `<div style="margin-top:8px;"><button class="botao botao-primario botao-pequeno" data-conferir-patrimonio="${escaparHtml(eq.patrimonio)}">Abrir para Conferir</button></div>` : ""}
        </div>
      `
        )
        .join("");
      return;
    }

    const origem = sub === "conferidos" ? detalhe.conferidos : detalhe.divergentes;
    const filtrados = termo
      ? origem.filter((it) =>
          [
            it.patrimonio,
            it.numeroSerieCadastrado,
            it.numeroSerieInformado,
            it.equipamentoResumo,
            it.localCadastrado,
            it.localEncontrado,
            it.observacao,
          ]
            .join(" ")
            .toLowerCase()
            .includes(termo)
        )
      : origem;

    if (filtrados.length === 0) {
      btnMais.classList.add("oculto");
      lista.innerHTML = `<div class="estado-vazio">Nenhum item nesta lista.</div>`;
      return;
    }

    const fatia = filtrados.slice(0, this.limiteVisivel);
    const restantes = filtrados.length - fatia.length;
    btnMais.classList.toggle("oculto", restantes <= 0);
    if (restantes > 0) {
      btnMais.textContent = `Carregar mais (${restantes} restante${restantes > 1 ? "s" : ""})`;
    }

    lista.innerHTML = fatia
      .map(
        (it) => `
      <div class="item-historico ${it.status}">
        <div class="item-historico-data">${formatarDataHora(it.conferidoEm)} • Conferido por ${escaparHtml(it.usuarioNome || "—")}</div>
        <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div><strong>${escaparHtml(it.patrimonio)}</strong> — ${escaparHtml(it.equipamentoResumo)}</div>
          ${seloStatusConferencia(it.status)}
        </div>
        <div style="font-size: 0.85rem; color: #334155; margin-top: 4px;">
          Nº Série cadastrado: <span class="mono">${escaparHtml(it.numeroSerieCadastrado || "—")}</span>
          ${it.numeroSerieInformado ? ` | Informado: <strong class="mono">${escaparHtml(it.numeroSerieInformado)}</strong>` : ""}
        </div>
        ${it.localEncontrado ? `<div style="font-size: 0.83rem; color: #475569;">Local encontrado: ${escaparHtml(it.localEncontrado)}</div>` : ""}
        ${it.observacao ? `<div style="font-size: 0.83rem; color: #b91c1c; margin-top: 2px;">Obs: ${escaparHtml(it.observacao)}</div>` : ""}
      </div>
    `
      )
      .join("");
  }
}
