import {
  escaparHtml,
  exibirAviso,
  obterElemento,
  seloStatusConferencia,
  seloStatusEquipamento,
} from "../nucleo/utilitarios.js";
import { AssistenteImportacao } from "../componentes/AssistenteImportacao.js";

const TAMANHO_PAGINA = 50;

export class TelaEquipamentos {
  constructor({
    estado,
    equipamentoServico,
    movimentacaoServico,
    planilhaServico,
    leitorCamera,
    modais,
    aoVerificarPatrimonio,
    aoAtualizarGeral,
    aoAtualizarConferenciaAtiva,
  }) {
    this.estado = estado;
    this.equipamentoServico = equipamentoServico;
    this.movimentacaoServico = movimentacaoServico;
    this.planilhaServico = planilhaServico;
    this.leitorCamera = leitorCamera;
    this.modais = modais;
    this.aoVerificarPatrimonio = aoVerificarPatrimonio;
    this.aoAtualizarGeral = aoAtualizarGeral;
    this.aoAtualizarConferenciaAtiva = aoAtualizarConferenciaAtiva;
    this._temporizadorFiltro = null;
    this.paginaAtual = 1;
    this.totalPaginas = 1;
    this.assistenteImportacao = new AssistenteImportacao({
      estado: this.estado,
      planilhaServico: this.planilhaServico,
      equipamentoServico: this.equipamentoServico,
      aoConcluirImportacao: (res) => {
        if (!res || !res.erros || res.erros.length === 0) {
          this.assistenteImportacao.resetar(true);
          this.modais.fechar("modal-planilhas");
        }
        this.aoAtualizarGeral();
        this.carregarLista(1);
      },
    });
    this._vincularEventos();
  }

  _vincularEventos() {
    obterElemento("btn-novo-equipamento").addEventListener("click", () => this.abrirModalCadastro());
    obterElemento("btn-abrir-planilhas").addEventListener("click", () => {
      this.assistenteImportacao.resetar(true);
      this._popularFiltrosExportacao();
      this.modais.abrir("modal-planilhas");
    });

    // Filtros (sempre voltam para a página 1)
    obterElemento("filtro-busca").addEventListener("input", () => {
      clearTimeout(this._temporizadorFiltro);
      this._temporizadorFiltro = setTimeout(() => this.carregarLista(1), 260);
    });
    ["filtro-tipo", "filtro-local", "filtro-status"].forEach((id) => {
      obterElemento(id).addEventListener("change", () => this.carregarLista(1));
    });

    // Paginação
    obterElemento("btn-pag-anterior").addEventListener("click", () => {
      if (this.paginaAtual > 1) {
        this.carregarLista(this.paginaAtual - 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
    obterElemento("btn-pag-proxima").addEventListener("click", () => {
      if (this.paginaAtual < this.totalPaginas) {
        this.carregarLista(this.paginaAtual + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    // Cliques na lista
    obterElemento("lista-equipamentos").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-acao]");
      if (btn) {
        e.stopPropagation();
        const acao = btn.dataset.acao;
        if (acao === "verificar") {
          this.aoVerificarPatrimonio(btn.dataset.patrimonio);
          return;
        }
        const eq = this.estado.equipamentos.find((x) => x.id === Number(btn.dataset.id));
        if (!eq) return;
        if (acao === "mover") this.abrirModalMover(eq);
        if (acao === "editar") this.abrirModalCadastro(eq);
        return;
      }
      const cartao = e.target.closest(".item-equipamento[data-eq-id]");
      if (cartao) {
        const eq = this.estado.equipamentos.find((x) => x.id === Number(cartao.dataset.eqId));
        if (eq) this.aoVerificarPatrimonio(eq.patrimonio);
      }
    });

    // Scanner nos campos do formulário
    obterElemento("btn-ler-patrimonio").addEventListener("click", () => {
      this.leitorCamera.abrir("Ler Código de Barras do Patrimônio", (codigo) => {
        obterElemento("eq-patrimonio").value = codigo;
      });
    });

    obterElemento("btn-ler-serie").addEventListener("click", () => {
      this.leitorCamera.abrir("Ler Código de Barras do Nº de Série", (codigo) => {
        obterElemento("eq-serie").value = codigo;
      });
    });

    const checarMudancaLocal = () => {
      if (!obterElemento("eq-id").value) return;
      const mudou =
        obterElemento("eq-localizacao").value.trim() !== obterElemento("eq-local-original").value.trim() ||
        obterElemento("eq-responsavel").value.trim() !== obterElemento("eq-resp-original").value.trim();
      obterElemento("grupo-motivo-mov").classList.toggle("oculto", !mudou);
    };
    obterElemento("eq-localizacao").addEventListener("input", checarMudancaLocal);
    obterElemento("eq-responsavel").addEventListener("input", checarMudancaLocal);

    // Salvar equipamento
    obterElemento("form-equipamento").addEventListener("submit", async (e) => {
      e.preventDefault();
      const idTexto = obterElemento("eq-id").value;
      const dados = {
        nome: obterElemento("eq-nome").value.trim(),
        entidade: obterElemento("eq-entidade").value.trim(),
        patrimonio: obterElemento("eq-patrimonio").value.trim(),
        numeroSerie: obterElemento("eq-serie").value.trim(),
        tipo: obterElemento("eq-tipo").value.trim(),
        marca: obterElemento("eq-marca").value.trim(),
        modelo: obterElemento("eq-modelo").value.trim(),
        localizacao: obterElemento("eq-localizacao").value.trim(),
        responsavel: obterElemento("eq-responsavel").value.trim(),
        status: obterElemento("eq-status").value,
        rede: obterElemento("eq-rede").value.trim(),
        conectividadeIp: obterElemento("eq-ip").value.trim(),
        observacoes: obterElemento("eq-obs").value.trim(),
      };
      const motivo = obterElemento("eq-motivo").value.trim();

      try {
        const salvo = idTexto
          ? await this.equipamentoServico.atualizarEquipamento(
              Number(idTexto),
              dados,
              motivo,
              this.estado.usuarioAtual.id
            )
          : await this.equipamentoServico.criarEquipamento(
              dados,
              this.estado.usuarioAtual.id,
              this.estado.obterRegionalAtivaId()
            );

        this.modais.fechar("modal-equipamento");
        exibirAviso(idTexto ? "Equipamento atualizado!" : "Equipamento cadastrado com sucesso!", "sucesso");
        this.aoAtualizarGeral();
        if (this.estado.abaAtual === "equipamentos") this.carregarLista(this.paginaAtual);
        if (this.estado.abaAtual === "verificacao") this.aoVerificarPatrimonio(salvo.patrimonio);
        if (this.estado.abaAtual === "conferencia" && this.estado.sessaoConferenciaAtivaId) {
          this.aoAtualizarConferenciaAtiva(salvo.patrimonio);
        }
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    // Excluir equipamento (somente Admin)
    obterElemento("btn-excluir-equipamento").addEventListener("click", async () => {
      const idTexto = obterElemento("eq-id").value;
      if (!idTexto || !confirm("Tem certeza que deseja excluir este equipamento e seu histórico?")) return;
      try {
        await this.equipamentoServico.excluirEquipamento(Number(idTexto));
        this.modais.fechar("modal-equipamento");
        exibirAviso("Equipamento excluído.", "sucesso");
        obterElemento("resultado-verificacao").innerHTML = "";
        this.aoAtualizarGeral();
        if (this.estado.abaAtual === "equipamentos") this.carregarLista(this.paginaAtual);
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    // Movimentação rápida
    obterElemento("form-mover").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = Number(obterElemento("mover-eq-id").value);
      try {
        const salvo = await this.equipamentoServico.moverEquipamento(
          id,
          obterElemento("mover-local-novo").value,
          obterElemento("mover-resp-novo").value,
          obterElemento("mover-motivo").value,
          this.estado.usuarioAtual.id
        );
        this.modais.fechar("modal-mover");
        exibirAviso("Movimentação registrada com sucesso!", "sucesso");
        this.aoAtualizarGeral();
        if (this.estado.abaAtual === "equipamentos") this.carregarLista(this.paginaAtual);
        if (this.estado.abaAtual === "verificacao") this.aoVerificarPatrimonio(salvo.patrimonio);
        if (this.estado.abaAtual === "conferencia" && this.estado.sessaoConferenciaAtivaId) {
          this.aoAtualizarConferenciaAtiva(null);
        }
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    // Planilhas (Exportação filtrada por tipo/local sem limite de 1.000 linhas)
    obterElemento("btn-exportar-xlsx").addEventListener("click", async () => {
      const btn = obterElemento("btn-exportar-xlsx");
      const tipo = obterElemento("exp-tipo").value;
      const localizacao = obterElemento("exp-local").value;
      const rotulo = tipo === "__COMPUTADORES__" ? "computadores" : tipo || "todos";
      btn.disabled = true;
      btn.textContent = "Gerando Excel...";
      try {
        const regionalId = this.estado.obterRegionalAtivaId();
        const [eqs, todasMovs] = await Promise.all([
          this.equipamentoServico.listarTodosEquipamentos({ regionalId, tipo, localizacao }),
          this.movimentacaoServico.listarTodasMovimentacoes(regionalId),
        ]);
        if (eqs.length === 0) {
          exibirAviso("Nenhum equipamento encontrado para o filtro escolhido.", "alerta");
          return;
        }
        const ids = new Set(eqs.map((e) => e.id));
        const movsFiltradas = tipo || localizacao ? todasMovs.filter((m) => ids.has(m.equipamentoId)) : todasMovs;
        this.planilhaServico.exportarInventarioExcel(eqs, movsFiltradas, rotulo);
        exibirAviso(`Excel gerado com ${eqs.length} equipamento(s)!`, "sucesso");
      } catch (err) {
        exibirAviso(err.message, "erro");
      } finally {
        btn.disabled = false;
        btn.textContent = "Baixar Excel (.xlsx)";
      }
    });

    obterElemento("btn-exportar-glpi").addEventListener("click", async () => {
      const btn = obterElemento("btn-exportar-glpi");
      const tipo = obterElemento("exp-tipo").value;
      const localizacao = obterElemento("exp-local").value;
      const rotulo = tipo === "__COMPUTADORES__" ? "computadores" : tipo || "todos";
      btn.disabled = true;
      btn.textContent = "Gerando CSV GLPI...";
      try {
        const eqs = await this.equipamentoServico.listarTodosEquipamentos({
          regionalId: this.estado.obterRegionalAtivaId(),
          tipo,
          localizacao,
        });
        if (eqs.length === 0) {
          exibirAviso("Nenhum equipamento encontrado para o filtro escolhido.", "alerta");
          return;
        }
        this.planilhaServico.exportarGlpiCsv(eqs, rotulo);
        exibirAviso(`CSV padrão GLPI gerado com ${eqs.length} equipamento(s)!`, "sucesso");
      } catch (err) {
        exibirAviso(err.message, "erro");
      } finally {
        btn.disabled = false;
        btn.textContent = "Baixar CSV Padrão GLPI (.csv)";
      }
    });
  }

  _popularFiltrosExportacao() {
    const selTipo = obterElemento("exp-tipo");
    const tipoTela = obterElemento("filtro-tipo").value;
    selTipo.innerHTML =
      `<option value="">Todos os equipamentos</option>` +
      `<option value="__COMPUTADORES__">Computadores (Desktop + Notebook + Mini PC)</option>` +
      (this.estado.tipos || [])
        .map((t) => `<option value="${escaparHtml(t)}">${escaparHtml(t)}</option>`)
        .join("");
    selTipo.value = tipoTela || "__COMPUTADORES__";

    const selLocal = obterElemento("exp-local");
    const localTela = obterElemento("filtro-local").value;
    selLocal.innerHTML =
      `<option value="">Todos os locais</option>` +
      (this.estado.localizacoes || [])
        .map((l) => `<option value="${escaparHtml(l)}">${escaparHtml(l)}</option>`)
        .join("");
    selLocal.value = localTela || "";
  }

  async carregarLista(pagina = 1) {
    const regionalId = this.estado.obterRegionalAtivaId();
    if (!regionalId) return;
    this.paginaAtual = Math.max(1, pagina);
    try {
      const resp = await this.equipamentoServico.listarEquipamentosPaginado({
        regionalId,
        busca: obterElemento("filtro-busca").value,
        tipo: obterElemento("filtro-tipo").value,
        localizacao: obterElemento("filtro-local").value,
        status: obterElemento("filtro-status").value,
        pagina: this.paginaAtual,
        tamanhoPagina: TAMANHO_PAGINA,
      });

      this.estado.equipamentos = resp.itens;
      this.paginaAtual = resp.pagina;
      this.totalPaginas = resp.totalPaginas;

      const inicio = resp.total === 0 ? 0 : (resp.pagina - 1) * resp.tamanhoPagina + 1;
      const fim = Math.min(resp.pagina * resp.tamanhoPagina, resp.total);
      obterElemento("contagem-equipamentos").textContent =
        resp.total === 0
          ? "0 equipamentos encontrados"
          : `Exibindo ${inicio}–${fim} de ${resp.total.toLocaleString("pt-BR")} equipamento(s)`;

      const barraPag = obterElemento("paginacao-equipamentos");
      barraPag.classList.toggle("oculto", resp.totalPaginas <= 1);
      obterElemento("info-paginacao").textContent = `Página ${resp.pagina} de ${resp.totalPaginas}`;
      obterElemento("btn-pag-anterior").disabled = resp.pagina <= 1;
      obterElemento("btn-pag-proxima").disabled = resp.pagina >= resp.totalPaginas;

      const lista = obterElemento("lista-equipamentos");
      if (resp.itens.length === 0) {
        lista.innerHTML = `<div class="estado-vazio">Nenhum equipamento encontrado com os filtros atuais.</div>`;
        return;
      }
      lista.innerHTML = resp.itens
        .map((eq) => {
          const classeStatus =
            eq.ultimaConferenciaStatus === "ok"
              ? "status-conf-ok"
              : eq.ultimaConferenciaStatus === "divergente"
              ? "status-conf-divergente"
              : "status-conf-pendente";
          return `
        <div class="item-equipamento card-eq ${classeStatus}" data-eq-id="${eq.id}">
          <div class="card-eq-cabecalho">
            <div class="card-eq-identidade">
              <span class="etiqueta-patrimonio">${escaparHtml(eq.patrimonio)}</span>
              ${eq.nome ? `<span class="chip-hostname mono">${escaparHtml(eq.nome)}</span>` : ""}
            </div>
            <div class="card-eq-selos">
              ${seloStatusEquipamento(eq.status)}
              ${seloStatusConferencia(eq.ultimaConferenciaStatus)}
            </div>
          </div>

          <div class="card-eq-titulo">${escaparHtml(eq.resumo || eq.nome || "Equipamento")}</div>

          <div class="card-eq-grade">
            <div class="card-eq-campo">
              <span class="card-eq-rotulo">Nº de Série</span>
              <strong class="card-eq-valor mono">${escaparHtml(eq.numeroSerie || "—")}</strong>
            </div>
            <div class="card-eq-campo">
              <span class="card-eq-rotulo">Usuário</span>
              <strong class="card-eq-valor">${escaparHtml(eq.responsavel || "—")}</strong>
            </div>
            <div class="card-eq-campo ${eq.ipv4Principal ? "" : "card-eq-campo-cheio"}">
              <span class="card-eq-rotulo">Localização</span>
              <strong class="card-eq-valor">${escaparHtml(eq.localizacao || "—")}</strong>
            </div>
            ${
              eq.ipv4Principal
                ? `<div class="card-eq-campo">
                    <span class="card-eq-rotulo">IP</span>
                    <strong class="card-eq-valor mono">${escaparHtml(eq.ipv4Principal)}</strong>
                  </div>`
                : ""
            }
          </div>

          <div class="card-eq-acoes">
            <button type="button" class="btn-acao-card btn-acao-verificar" data-acao="verificar" data-patrimonio="${escaparHtml(eq.patrimonio)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
              Verificar
            </button>
            <button type="button" class="btn-acao-card btn-acao-mover" data-acao="mover" data-id="${eq.id}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
              Mover
            </button>
            <button type="button" class="btn-acao-card btn-acao-editar" data-acao="editar" data-id="${eq.id}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              Editar
            </button>
          </div>
        </div>
      `;
        })
        .join("");
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  abrirModalCadastro(eq = null, patrimonioInicial = "") {
    obterElemento("eq-id").value = eq ? eq.id : "";
    obterElemento("eq-modal-titulo").textContent = eq
      ? `Editar Patrimônio ${eq.patrimonio}`
      : "Cadastrar Equipamento";
    obterElemento("eq-nome").value = eq ? eq.nome : "";
    const entidadePadrao = (this.estado.regionalAtiva && this.estado.regionalAtiva.entidadeGlpi) || "";
    obterElemento("eq-entidade").value = eq ? eq.entidade : entidadePadrao;
    obterElemento("eq-patrimonio").value = eq ? eq.patrimonio : patrimonioInicial;
    obterElemento("eq-serie").value = eq ? eq.numeroSerie : "";
    obterElemento("eq-tipo").value = eq ? eq.tipo : "Desktop";
    obterElemento("eq-marca").value = eq ? eq.marca : "";
    obterElemento("eq-modelo").value = eq ? eq.modelo : "";
    obterElemento("eq-localizacao").value = eq ? eq.localizacao : "";
    obterElemento("eq-responsavel").value = eq ? eq.responsavel : "";
    obterElemento("eq-status").value = eq ? eq.status : "Em Uso";
    obterElemento("eq-rede").value = eq ? eq.rede : "";
    obterElemento("eq-ip").value = eq ? eq.conectividadeIp : "";
    obterElemento("eq-obs").value = eq ? eq.observacoes : "";
    obterElemento("eq-local-original").value = eq ? eq.localizacao : "";
    obterElemento("eq-resp-original").value = eq ? eq.responsavel : "";
    obterElemento("eq-motivo").value = "";
    obterElemento("grupo-motivo-mov").classList.add("oculto");

    obterElemento("btn-excluir-equipamento").classList.toggle("oculto", !(eq && this.estado.ehAdministrador()));
    this.modais.abrir("modal-equipamento");
  }

  abrirModalMover(eq) {
    obterElemento("mover-eq-id").value = eq.id;
    obterElemento("mover-eq-resumo").innerHTML = `
      <strong>${escaparHtml(eq.patrimonio)}</strong> — ${escaparHtml(eq.resumo)}<br/>
      Local atual: <strong>${escaparHtml(eq.localizacao || "Não informado")}</strong> • Responsável atual: <strong>${escaparHtml(eq.responsavel || "—")}</strong>
    `;
    obterElemento("mover-local-novo").value = eq.localizacao || "";
    obterElemento("mover-resp-novo").value = eq.responsavel || "";
    obterElemento("mover-motivo").value = "";
    this.modais.abrir("modal-mover");
  }
}
