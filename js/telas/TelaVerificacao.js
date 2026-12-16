import {
  escaparHtml,
  exibirAviso,
  formatarDataHora,
  obterElemento,
  seloStatusConferencia,
  seloStatusEquipamento,
} from "../nucleo/utilitarios.js";
import { equipamentoCombinaTipo } from "../modelos/SessaoConferencia.js";

export class TelaVerificacao {
  constructor({
    estado,
    equipamentoServico,
    conferenciaServico,
    leitorCamera,
    modais,
    aoAbrirCadastro,
    aoAbrirMover,
    aoAtualizarGeral,
  }) {
    this.estado = estado;
    this.equipamentoServico = equipamentoServico;
    this.conferenciaServico = conferenciaServico;
    this.leitorCamera = leitorCamera;
    this.modais = modais;
    this.aoAbrirCadastro = aoAbrirCadastro;
    this.aoAbrirMover = aoAbrirMover;
    this.aoAtualizarGeral = aoAtualizarGeral;
    this._vincularEventos();
  }

  _vincularEventos() {
    obterElemento("btn-escanear-principal").addEventListener("click", () => {
      this.leitorCamera.abrir("Ler Patrimônio ou Nº de Série", (codigo) => {
        obterElemento("input-busca-manual").value = "";
        this.consultarECarregarCartao(codigo, "resultado-verificacao", null);
      });
    });

    obterElemento("form-busca-manual").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = obterElemento("input-busca-manual");
      const codigo = input.value.trim();
      input.value = "";
      if (codigo) {
        this.consultarECarregarCartao(codigo, "resultado-verificacao", null);
      }
    });

    obterElemento("btn-inicio-novo-eq").addEventListener("click", () => this.aoAbrirCadastro(null, ""));

    // Modal de divergência (compartilhado entre Verificação e Conferência)
    obterElemento("btn-ler-serie-divergencia").addEventListener("click", () => {
      this.leitorCamera.abrir("Ler Nº de Série Físico", (codigo) => {
        obterElemento("div-serie").value = codigo;
      });
    });

    obterElemento("form-divergencia").addEventListener("submit", async (e) => {
      e.preventDefault();
      const equipamentoId = Number(obterElemento("div-eq-id").value);
      const sessaoIdTexto = obterElemento("div-sessao-id").value;
      const sessaoId = sessaoIdTexto ? Number(sessaoIdTexto) : null;
      const patrimonio = obterElemento("div-patrimonio").value;

      try {
        await this.conferenciaServico.registrarConferencia(
          {
            equipamentoId,
            sessaoId,
            status: "divergente",
            numeroSerieInformado: obterElemento("div-serie").value,
            localEncontrado: obterElemento("div-local").value,
            observacao: obterElemento("div-obs").value,
          },
          this.estado.usuarioAtual.id,
          this.estado.obterRegionalAtivaId()
        );
        this.modais.fechar("modal-divergencia");
        obterElemento("div-serie").value = "";
        obterElemento("div-obs").value = "";
        obterElemento("input-busca-manual").value = "";
        obterElemento("input-conferencia-manual").value = "";
        exibirAviso("Divergência registrada com sucesso!", "alerta");
        if (sessaoId && this.aoAtualizarConferencia) {
          obterElemento("conferencia-item-ativo").innerHTML = "";
          await Promise.all([this.aoAtualizarConferencia(sessaoId), this.aoAtualizarGeral()]);
        } else {
          await Promise.all([
            this.consultarECarregarCartao(patrimonio, "resultado-verificacao", null),
            this.aoAtualizarGeral(),
          ]);
        }
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });
  }

  async carregarPainel() {
    const regionalId = this.estado.obterRegionalAtivaId();
    if (!regionalId) return;
    try {
      const resumo = await this.equipamentoServico.obterResumoPainel(regionalId);
      this.estado.localizacoes = resumo.localizacoes;
      this.estado.tipos = resumo.tipos;

      obterElemento("ind-total").textContent = resumo.totais.equipamentos;
      obterElemento("ind-ok").textContent = resumo.totais.conferidosOk;
      obterElemento("ind-divergente").textContent = resumo.totais.divergentes;
      obterElemento("ind-pendente").textContent = resumo.totais.semConferencia;

      obterElemento("lista-locais-sugestao").innerHTML = resumo.localizacoes
        .map((l) => `<option value="${escaparHtml(l)}"></option>`)
        .join("");

      const filtroTipo = obterElemento("filtro-tipo");
      const tipoPrev = filtroTipo.value;
      filtroTipo.innerHTML =
        `<option value="">Todos os tipos</option>` +
        resumo.tipos.map((t) => `<option value="${escaparHtml(t)}">${escaparHtml(t)}</option>`).join("");
      filtroTipo.value = tipoPrev;

      const filtroLocal = obterElemento("filtro-local");
      const localPrev = filtroLocal.value;
      filtroLocal.innerHTML =
        `<option value="">Todos os locais</option>` +
        resumo.localizacoes.map((l) => `<option value="${escaparHtml(l)}">${escaparHtml(l)}</option>`).join("");
      filtroLocal.value = localPrev;

      this._renderizarMovimentacoesRecentes(resumo.movimentacoesRecentes);
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  _renderizarMovimentacoesRecentes(movs) {
    const el = obterElemento("inicio-movimentacoes-recentes");
    if (!movs || movs.length === 0) {
      el.innerHTML = `<div class="estado-vazio">Nenhuma movimentação registrada ainda.</div>`;
      return;
    }
    el.innerHTML = movs
      .map(
        (m) => `
      <div class="item-historico">
        <div class="item-historico-data">${formatarDataHora(m.criadoEm)} • ${escaparHtml(m.usuarioNome || "Sistema")}</div>
        <div><strong>${escaparHtml(m.patrimonio)}</strong> (${escaparHtml(m.equipamentoResumo)})</div>
        <div style="font-size: 0.88rem; color: #334155;">
          Local: <strong>${escaparHtml(m.localAnterior || "—")}</strong> → <strong>${escaparHtml(m.localNovo || "—")}</strong>
        </div>
        ${m.motivo ? `<div style="font-size: 0.82rem; color: #64748b;">Motivo: ${escaparHtml(m.motivo)}</div>` : ""}
      </div>
    `
      )
      .join("");
  }

  abrirModalDivergencia(eq, sessaoId = null) {
    obterElemento("div-eq-id").value = eq.id;
    obterElemento("div-sessao-id").value = sessaoId || "";
    obterElemento("div-patrimonio").value = eq.patrimonio;
    obterElemento("div-eq-resumo").innerHTML = `
      <strong>${escaparHtml(eq.patrimonio)}</strong> — ${escaparHtml(eq.resumo)}<br/>
      Nº Série cadastrado: <strong class="mono">${escaparHtml(eq.numeroSerie || "—")}</strong> • Local: <strong>${escaparHtml(eq.localizacao || "—")}</strong>
    `;
    obterElemento("div-serie").value = "";
    obterElemento("div-local").value = eq.localizacao || "";
    obterElemento("div-obs").value = "";
    this.modais.abrir("modal-divergencia");
  }

  async consultarECarregarCartao(codigo, idContainer = "resultado-verificacao", sessaoId = null, aoConferirSessao = null) {
    const limpo = String(codigo || "").trim();
    if (!limpo) return;
    if (aoConferirSessao) this.aoAtualizarConferencia = aoConferirSessao;

    const container = obterElemento(idContainer);
    container.innerHTML = `<div class="cartao"><p>Consultando código <strong>${escaparHtml(limpo)}</strong>...</p></div>`;

    try {
      const resultado = await this.equipamentoServico.consultarPorCodigo(
        limpo,
        this.estado.obterRegionalAtivaId()
      );
      this._renderizarCartaoVerificacao(resultado, idContainer, sessaoId, aoConferirSessao);
    } catch (err) {
      container.innerHTML = `<div class="alerta alerta-perigo">${escaparHtml(err.message)}</div>`;
    }
  }

  _renderizarCartaoVerificacao(dados, idContainer, sessaoId, aoConferirSessao) {
    const container = obterElemento(idContainer);

    if (!dados.encontrado) {
      const idBotao = `btn-cadastrar-lido-${idContainer}`;
      container.innerHTML = `
        <div class="cartao" style="border: 2px solid #f59e0b;">
          <div class="verificacao-cabecalho">
            <div>
              <span class="etiqueta-patrimonio">${escaparHtml(dados.codigo)}</span>
              <h3 style="margin-top: 8px; color: #b45309;">Equipamento não encontrado</h3>
            </div>
            <button class="botao botao-fantasma botao-pequeno" id="btn-fechar-res-${idContainer}">Fechar</button>
          </div>
          <p style="font-size: 0.92rem; color: #475569; margin-bottom: 14px;">
            O código <strong>${escaparHtml(dados.codigo)}</strong> ainda não está cadastrado no inventário. Deseja cadastrar agora?
          </p>
          <button class="botao botao-primario botao-bloco" id="${idBotao}">
            + Cadastrar Patrimônio ${escaparHtml(dados.codigo)}
          </button>
        </div>
      `;
      obterElemento(`btn-fechar-res-${idContainer}`).addEventListener("click", () => {
        container.innerHTML = "";
      });
      obterElemento(idBotao).addEventListener("click", () => this.aoAbrirCadastro(null, dados.codigo));
      return;
    }

    const eq = dados.equipamento;
    const serieTexto = eq.numeroSerie ? escaparHtml(eq.numeroSerie) : "Não informado";
    const sufixo = sessaoId ? `conf-${sessaoId}` : "inicio";

    const ipsFormatados =
      eq.listaIps.length > 0
        ? eq.listaIps.map((ip) => `<div class="mono" style="font-size:0.84rem;">${escaparHtml(ip)}</div>`).join("")
        : "Não informado";

    const sessaoAtiva =
      sessaoId && this.estado.detalheConferenciaAtiva && Number(this.estado.detalheConferenciaAtiva.sessao.id) === Number(sessaoId)
        ? this.estado.detalheConferenciaAtiva.sessao
        : null;
    const foraDoTipoSessao =
      sessaoAtiva && sessaoAtiva.tipoFiltro && !equipamentoCombinaTipo(eq.tipo, sessaoAtiva.tipoFiltro);

    container.innerHTML = `
      <div class="cartao cartao-verificacao">
        ${
          foraDoTipoSessao
            ? `<div class="alerta alerta-aviso" style="margin-bottom: 12px;">
                <strong>Atenção:</strong> este equipamento é do tipo <strong>${escaparHtml(eq.tipo || "Outro")}</strong> e está fora do filtro desta conferência (<strong>${escaparHtml(sessaoAtiva.rotuloTipoFiltro)}</strong>).
              </div>`
            : ""
        }
        <div class="verificacao-cabecalho">
          <div>
            <span class="etiqueta-patrimonio">${escaparHtml(eq.patrimonio)}</span>
            ${eq.nome ? `<span class="selo selo-neutro mono" style="margin-left: 6px;">${escaparHtml(eq.nome)}</span>` : ""}
            <h3 style="margin-top: 8px;">${escaparHtml(eq.resumo || eq.nome)}</h3>
            <div style="display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap;">
              ${seloStatusEquipamento(eq.status)}
              ${seloStatusConferencia(eq.ultimaConferenciaStatus)}
              ${dados.encontradoPor === "numero_serie" ? `<span class="selo selo-info">Encontrado pelo Nº de Série</span>` : ""}
            </div>
          </div>
          <button class="botao botao-fantasma botao-pequeno" id="btn-fechar-card-${sufixo}">Fechar</button>
        </div>

        <div class="destaque-serie">
          <div class="destaque-serie-rotulo">Número de Série Cadastrado — Confira com o Equipamento</div>
          <div class="destaque-serie-valor">${serieTexto}</div>
          <button type="button" class="botao botao-contorno botao-pequeno" id="btn-comparar-serie-${sufixo}">
            Escanear Nº de Série para Comparar
          </button>
          <div id="caixa-comparacao-serie-${sufixo}"></div>
        </div>

        <div class="grade-informacoes">
          <div class="bloco-info">
            <span>Nome</span>
            <strong class="mono">${escaparHtml(eq.nome || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Entidade</span>
            <strong>${escaparHtml(eq.entidade || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Tipo</span>
            <strong>${escaparHtml(eq.tipo || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Fabricante</span>
            <strong>${escaparHtml(eq.marca || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Modelo</span>
            <strong>${escaparHtml(eq.modelo || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Número de Inventário</span>
            <strong class="mono">${escaparHtml(eq.patrimonio || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Status</span>
            <strong>${escaparHtml(eq.status || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Usuário</span>
            <strong>${escaparHtml(eq.responsavel || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Número de Série</span>
            <strong class="mono">${escaparHtml(eq.numeroSerie || "—")}</strong>
          </div>
          <div class="bloco-info">
            <span>Última Atualização</span>
            <strong>${formatarDataHora(eq.atualizadoEm || eq.criadoEm)}</strong>
          </div>
          <div class="bloco-info" style="grid-column: 1 / -1;">
            <span>Localização</span>
            <strong>${escaparHtml(eq.localizacao || "Não informada")}</strong>
          </div>
          <div class="bloco-info" style="grid-column: 1 / -1;">
            <span>Conectividade - IP</span>
            <strong>${ipsFormatados}</strong>
          </div>
          <div class="bloco-info">
            <span>Última Conferência</span>
            <strong>${eq.ultimaConferenciaEm ? formatarDataHora(eq.ultimaConferenciaEm) : "Nunca conferido"}</strong>
          </div>
          <div class="bloco-info">
            <span>Conferido por</span>
            <strong>${escaparHtml(eq.ultimaConferenciaPorNome || "—")}</strong>
          </div>
        </div>

        ${
          eq.observacoes
            ? `<div class="alerta alerta-info" style="margin-bottom: 10px;"><strong>Obs:</strong> ${escaparHtml(eq.observacoes)}</div>`
            : ""
        }

        <div class="grade-acoes">
          <button class="botao botao-sucesso" id="btn-ok-${sufixo}">✓ Confirmar OK</button>
          <button class="botao botao-perigo" id="btn-div-${sufixo}">! Divergência</button>
          <button class="botao botao-alerta" id="btn-mover-${sufixo}">⇄ Mover Local</button>
          <button class="botao botao-contorno" id="btn-editar-${sufixo}">✎ Editar</button>
        </div>

        ${
          !sessaoId && dados.movimentacoes.length > 0
            ? `
          <details style="margin-top: 14px;">
            <summary style="cursor: pointer; font-weight: 700; font-size: 0.9rem; color: #334155;">
              Histórico deste equipamento (${dados.movimentacoes.length} movimentações)
            </summary>
            <div style="margin-top: 10px;">
              ${dados.movimentacoes
                .slice(0, 5)
                .map(
                  (m) => `
                <div class="item-historico">
                  <div class="item-historico-data">${formatarDataHora(m.criadoEm)} • ${escaparHtml(m.usuarioNome)}</div>
                  <div style="font-size: 0.86rem;">${escaparHtml(m.localAnterior || "—")} → <strong>${escaparHtml(m.localNovo || "—")}</strong></div>
                  ${m.motivo ? `<div style="font-size: 0.8rem; color: #64748b;">${escaparHtml(m.motivo)}</div>` : ""}
                </div>
              `
                )
                .join("")}
            </div>
          </details>
        `
            : ""
        }
      </div>
    `;

    obterElemento(`btn-fechar-card-${sufixo}`).addEventListener("click", () => {
      container.innerHTML = "";
    });

    obterElemento(`btn-comparar-serie-${sufixo}`).addEventListener("click", () => {
      this.leitorCamera.abrir("Escanear Número de Série", (serieLida) => {
        const caixa = obterElemento(`caixa-comparacao-serie-${sufixo}`);
        const esperado = eq.numeroSerie.trim().toLowerCase();
        const lido = serieLida.trim().toLowerCase();
        const candidatos = this.equipamentoServico.extrairCandidatosSerial(serieLida).map((c) => c.toLowerCase());
        const bateu =
          Boolean(esperado) &&
          (esperado === lido ||
            candidatos.includes(esperado) ||
            (esperado.length >= 6 && lido.replace(/[^a-z0-9]/g, "").endsWith(esperado.replace(/[^a-z0-9]/g, ""))));
        if (!esperado) {
          caixa.innerHTML = `<div class="resultado-comparacao-serie divergente">Equipamento sem nº de série cadastrado. Lido: ${escaparHtml(serieLida)}</div>`;
        } else if (bateu) {
          caixa.innerHTML = `<div class="resultado-comparacao-serie bateu">✓ NÚMERO DE SÉRIE CONFERE! (${escaparHtml(serieLida)})</div>`;
          exibirAviso("Número de série confere perfeitamente!", "sucesso");
        } else {
          caixa.innerHTML = `<div class="resultado-comparacao-serie divergente">✗ DIVERGENTE! Lido: ${escaparHtml(serieLida)} (Esperado: ${escaparHtml(eq.numeroSerie)})</div>`;
          exibirAviso("Atenção: número de série divergente!", "erro");
        }
      });
    });

    const btnOk = obterElemento(`btn-ok-${sufixo}`);
    btnOk.addEventListener("click", async () => {
      btnOk.disabled = true;
      try {
        await this.conferenciaServico.registrarConferencia(
          {
            equipamentoId: eq.id,
            sessaoId,
            status: "ok",
            localEncontrado: eq.localizacao,
            tipoEquipamento: eq.tipo,
          },
          this.estado.usuarioAtual.id,
          this.estado.obterRegionalAtivaId()
        );
        obterElemento("input-busca-manual").value = "";
        obterElemento("input-conferencia-manual").value = "";
        exibirAviso(`Patrimônio ${eq.patrimonio} confirmado como OK!`, "sucesso");
        if (sessaoId && aoConferirSessao) {
          container.innerHTML = "";
          await Promise.all([aoConferirSessao(sessaoId), this.aoAtualizarGeral()]);
        } else {
          await Promise.all([
            this.consultarECarregarCartao(eq.patrimonio, idContainer, null),
            this.aoAtualizarGeral(),
          ]);
        }
      } catch (err) {
        btnOk.disabled = false;
        exibirAviso(err.message, "erro");
      }
    });

    obterElemento(`btn-div-${sufixo}`).addEventListener("click", () => {
      this.abrirModalDivergencia(eq, sessaoId);
    });

    obterElemento(`btn-mover-${sufixo}`).addEventListener("click", () => {
      this.aoAbrirMover(eq);
    });

    obterElemento(`btn-editar-${sufixo}`).addEventListener("click", () => {
      this.aoAbrirCadastro(eq, "");
    });
  }
}
