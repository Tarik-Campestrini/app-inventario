import { escaparHtml, exibirAviso, obterElemento } from "../nucleo/utilitarios.js";

/**
 * Painel Administrativo dedicado (Multi-Regional).
 * - Super Admin: gerencia todas as regionais, cria/edita regionais, gerencia todos os usuários e realiza manutenção.
 * - Admin Regional: visualiza resumo, gerencia usuários e realiza manutenção apenas na própria regional.
 */
export class TelaAdmin {
  constructor({
    estado,
    regionalServico,
    usuarioServico,
    equipamentoServico,
    conferenciaServico,
    modais,
    aoSelecionarRegional,
    aoAtualizarRegionais,
    aoAtualizarGeral,
  }) {
    this.estado = estado;
    this.regionalServico = regionalServico;
    this.usuarioServico = usuarioServico;
    this.equipamentoServico = equipamentoServico;
    this.conferenciaServico = conferenciaServico;
    this.modais = modais;
    this.aoSelecionarRegional = aoSelecionarRegional;
    this.aoAtualizarRegionais = aoAtualizarRegionais;
    this.aoAtualizarGeral = aoAtualizarGeral;

    this.subAbaAtual = "visao-geral";
    this._resumoRegionais = [];
    this._usuariosCache = [];

    this._vincularEventos();
  }

  _vincularEventos() {
    obterElemento("sub-abas-admin").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-admin-subaba]");
      if (!btn || btn.classList.contains("oculto")) return;
      this.abrirSubAba(btn.dataset.adminSubaba);
    });

    // Cliques nos cartões de resumo (Abrir Regional)
    obterElemento("admin-lista-visao-geral").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-abrir-regional]");
      if (btn && this.aoSelecionarRegional) {
        this.aoSelecionarRegional(Number(btn.dataset.abrirRegional), true);
      }
    });

    // Regionais (Super Admin)
    obterElemento("btn-nova-regional").addEventListener("click", () => this.abrirModalRegional(null));

    obterElemento("admin-lista-regionais").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-editar-regional]");
      if (!btn) return;
      const id = Number(btn.dataset.editarRegional);
      const reg = this.estado.regionaisDisponiveis.find((r) => r.id === id);
      if (reg) this.abrirModalRegional(reg);
    });

    obterElemento("form-regional").addEventListener("submit", async (e) => {
      e.preventDefault();
      const idTexto = obterElemento("reg-id").value;
      const payload = {
        nome: obterElemento("reg-nome").value,
        codigo: obterElemento("reg-codigo").value,
        entidadeGlpi: obterElemento("reg-entidade").value,
        ativa: obterElemento("reg-ativa").value === "true",
      };
      try {
        if (idTexto) {
          await this.regionalServico.atualizarRegional(Number(idTexto), payload);
          exibirAviso("Regional atualizada com sucesso!", "sucesso");
        } else {
          await this.regionalServico.criarRegional(payload);
          exibirAviso("Nova regional criada com sucesso!", "sucesso");
        }
        this.modais.fechar("modal-regional");
        if (this.aoAtualizarRegionais) await this.aoAtualizarRegionais();
        await this.carregarSubAbaAtual();
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    // Usuários
    obterElemento("admin-filtro-regional-usuarios").addEventListener("change", () => {
      this._carregarUsuarios();
    });

    obterElemento("btn-novo-usuario").addEventListener("click", () => this.abrirModalUsuario(null));

    obterElemento("admin-lista-usuarios").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-editar-usuario]");
      if (!btn) return;
      const alvo = this._usuariosCache.find((u) => u.id === btn.dataset.editarUsuario);
      if (alvo) this.abrirModalUsuario(alvo);
    });

    obterElemento("form-usuario").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = obterElemento("usr-id").value;
      const eu = this.estado.usuarioAtual;
      const perfil = obterElemento("usr-perfil").value;
      const regionalId = this.estado.ehSuperAdmin()
        ? Number(obterElemento("usr-regional").value)
        : eu.regionalId;

      if (!regionalId) {
        exibirAviso("Selecione a regional do usuário.", "alerta");
        return;
      }

      try {
        if (id) {
          if (id === eu.id && obterElemento("usr-ativo").value === "false") {
            throw new Error("Você não pode desativar seu próprio usuário.");
          }
          if (id === eu.id && !["admin", "super_admin"].includes(perfil)) {
            throw new Error("Você não pode remover sua própria permissão administrativa.");
          }
          if (id === eu.id && eu.ehSuperAdmin && perfil !== "super_admin") {
            throw new Error("Você não pode rebaixar seu próprio perfil de Super Admin.");
          }
          await this.usuarioServico.atualizarUsuario(id, {
            nomeCompleto: obterElemento("usr-nome").value,
            perfil,
            regionalId,
            ativo: obterElemento("usr-ativo").value === "true",
          });
          exibirAviso("Usuário atualizado com sucesso!", "sucesso");
        } else {
          await this.usuarioServico.criarUsuario({
            nomeCompleto: obterElemento("usr-nome").value,
            email: obterElemento("usr-email").value,
            senha: obterElemento("usr-senha").value,
            perfil,
            regionalId,
          });
          exibirAviso("Usuário criado com sucesso!", "sucesso");
        }
        this.modais.fechar("modal-usuario");
        await this._carregarUsuarios();
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    // Manutenção da Regional — Zerar Conferências (sem apagar equipamentos)
    obterElemento("form-manutencao-zerar-conferencia").addEventListener("submit", async (e) => {
      e.preventDefault();
      const regId = Number(obterElemento("manut-conf-regional").value);
      const reg = this.estado.regionaisDisponiveis.find((r) => r.id === regId);
      if (!reg) {
        exibirAviso("Selecione uma regional válida.", "alerta");
        return;
      }
      const excluirSessoes = obterElemento("manut-conf-excluir-sessoes").checked;
      const resumoAcao = excluirSessoes
        ? `Zerar o status "Conferido OK / Divergente" de TODOS os equipamentos e excluir as sessões de conferência de "${reg.nome}"?`
        : `Zerar apenas o status "Conferido OK / Divergente" dos equipamentos de "${reg.nome}" (mantendo as sessões salvas)?`;
      if (!confirm(`${resumoAcao}\n\nNenhum equipamento será apagado.`)) {
        return;
      }

      const btn = obterElemento("btn-zerar-conferencia-regional");
      btn.disabled = true;
      btn.textContent = "Zerando conferências...";
      try {
        await this.conferenciaServico.zerarConferenciasRegional(regId, excluirSessoes);
        exibirAviso(`Conferências de ${reg.nome} zeradas com sucesso!`, "sucesso");
        if (this.aoAtualizarGeral) this.aoAtualizarGeral();
        await this._carregarVisaoGeral();
      } catch (err) {
        exibirAviso(err.message, "erro");
      } finally {
        btn.disabled = false;
        btn.textContent = "Zerar Conferências da Regional";
      }
    });

    // Manutenção da Regional (Limpeza controlada)
    obterElemento("manut-regional").addEventListener("change", () => {
      obterElemento("manut-confirmacao").value = "";
      this._atualizarTextoConfirmacaoManutencao();
    });

    obterElemento("form-manutencao-limpeza").addEventListener("submit", async (e) => {
      e.preventDefault();
      const regId = Number(obterElemento("manut-regional").value);
      const reg = this.estado.regionaisDisponiveis.find((r) => r.id === regId);
      if (!reg) {
        exibirAviso("Selecione uma regional válida.", "alerta");
        return;
      }
      const categoria = obterElemento("manut-categoria").value;
      const confirmacao = obterElemento("manut-confirmacao").value.trim();
      if (confirmacao.toLowerCase() !== reg.nome.toLowerCase()) {
        exibirAviso(`Digite exatamente "${reg.nome}" para confirmar a limpeza.`, "alerta");
        return;
      }

      const btn = obterElemento("btn-executar-limpeza");
      btn.disabled = true;
      btn.textContent = "Limpando registros...";
      try {
        const removidos = await this.equipamentoServico.limparPorCategoria(regId, categoria);
        obterElemento("manut-confirmacao").value = "";
        exibirAviso(`Limpeza concluída: ${removidos} equipamento(s) removido(s) de ${reg.nome}.`, "sucesso");
        if (this.aoAtualizarRegionais) await this.aoAtualizarRegionais();
        await this._carregarVisaoGeral();
      } catch (err) {
        exibirAviso(err.message, "erro");
      } finally {
        btn.disabled = false;
        btn.textContent = "Executar Limpeza na Regional";
      }
    });
  }

  async carregar() {
    if (!this.estado.ehAdministrador()) return;
    const ehSuper = this.estado.ehSuperAdmin();

    // Mostra/oculta recursos exclusivos de Super Admin
    const btnSubRegionais = document.querySelector('#sub-abas-admin button[data-admin-subaba="regionais"]');
    if (btnSubRegionais) btnSubRegionais.classList.toggle("oculto", !ehSuper);
    obterElemento("grupo-filtro-regional-usuarios").classList.toggle("oculto", !ehSuper);

    if (!ehSuper && this.subAbaAtual === "regionais") {
      this.subAbaAtual = "visao-geral";
    }

    this._popularSelectsRegionais();
    await this.abrirSubAba(this.subAbaAtual);
  }

  async abrirSubAba(subAba) {
    this.subAbaAtual = subAba;
    document.querySelectorAll("#sub-abas-admin button").forEach((b) => {
      b.classList.toggle("ativo", b.dataset.adminSubaba === subAba);
    });
    document.querySelectorAll(".subsecao-admin").forEach((sec) => {
      sec.classList.toggle("oculto", sec.id !== `admin-secao-${subAba}`);
    });
    await this.carregarSubAbaAtual();
  }

  async carregarSubAbaAtual() {
    if (this.subAbaAtual === "visao-geral") await this._carregarVisaoGeral();
    if (this.subAbaAtual === "regionais") await this._carregarRegionais();
    if (this.subAbaAtual === "usuarios") await this._carregarUsuarios();
    if (this.subAbaAtual === "manutencao") this._atualizarTextoConfirmacaoManutencao();
  }

  _popularSelectsRegionais() {
    const regionais = this.estado.regionaisDisponiveis || [];
    const ehSuper = this.estado.ehSuperAdmin();
    const regAtivaId = this.estado.obterRegionalAtivaId();

    const filtroUsr = obterElemento("admin-filtro-regional-usuarios");
    const valorPrevio = filtroUsr.value;
    filtroUsr.innerHTML =
      `<option value="">Todas as regionais</option>` +
      regionais.map((r) => `<option value="${r.id}">${escaparHtml(r.nome)}</option>`).join("");
    if (valorPrevio && regionais.some((r) => String(r.id) === String(valorPrevio))) {
      filtroUsr.value = valorPrevio;
    }

    const selManutConf = obterElemento("manut-conf-regional");
    selManutConf.innerHTML = regionais
      .map((r) => `<option value="${r.id}">${escaparHtml(r.nome)}</option>`)
      .join("");
    if (regAtivaId) selManutConf.value = String(regAtivaId);
    selManutConf.disabled = !ehSuper;

    const selManut = obterElemento("manut-regional");
    selManut.innerHTML = regionais
      .map((r) => `<option value="${r.id}">${escaparHtml(r.nome)}</option>`)
      .join("");
    if (regAtivaId) selManut.value = String(regAtivaId);
    selManut.disabled = !ehSuper;
    this._atualizarTextoConfirmacaoManutencao();
  }

  _atualizarTextoConfirmacaoManutencao() {
    const regId = Number(obterElemento("manut-regional").value);
    const reg = (this.estado.regionaisDisponiveis || []).find((r) => r.id === regId);
    const rotulo = obterElemento("manut-nome-confirmar");
    if (rotulo) {
      rotulo.textContent = reg ? reg.nome : "—";
    }
  }

  async _carregarVisaoGeral() {
    try {
      const resumo = await this.regionalServico.obterResumoAdminRegionais();
      this._resumoRegionais = resumo;

      const totalEq = resumo.reduce((acc, r) => acc + r.totalEquipamentos, 0);
      const totalOk = resumo.reduce((acc, r) => acc + r.conferidosOk, 0);
      const totalUsr = resumo.reduce((acc, r) => acc + r.totalUsuarios, 0);

      obterElemento("admin-ind-regionais").textContent = resumo.length;
      obterElemento("admin-ind-equipamentos").textContent = totalEq.toLocaleString("pt-BR");
      obterElemento("admin-ind-ok").textContent = totalOk.toLocaleString("pt-BR");
      obterElemento("admin-ind-usuarios").textContent = totalUsr;

      const container = obterElemento("admin-lista-visao-geral");
      if (resumo.length === 0) {
        container.innerHTML = `<div class="estado-vazio">Nenhuma regional encontrada.</div>`;
        return;
      }

      const ehSuper = this.estado.ehSuperAdmin();
      const ativaId = this.estado.obterRegionalAtivaId();

      container.innerHTML = resumo
        .map(
          (r) => `
        <div class="item-equipamento" style="cursor:default; ${r.id === ativaId ? "border-color: var(--cor-primaria);" : ""}">
          <div class="item-equipamento-topo">
            <div>
              <span class="etiqueta-patrimonio" style="font-size: 0.84rem;">${escaparHtml(r.codigo)}</span>
              <strong style="margin-left: 8px; font-size: 1rem;">${escaparHtml(r.nome)}</strong>
              ${r.id === ativaId ? `<span class="selo selo-info" style="margin-left: 6px;">Regional ativa</span>` : ""}
            </div>
            <span class="selo ${r.ativa ? "selo-ok" : "selo-perigo"}">${r.ativa ? "Ativa" : "Inativa"}</span>
          </div>
          ${r.entidadeGlpi ? `<div style="font-size: 0.82rem; color: #64748b; margin-bottom: 6px;">Entidade GLPI: <strong>${escaparHtml(r.entidadeGlpi)}</strong></div>` : ""}
          <div class="item-equipamento-meta">
            <span><strong>Equipamentos:</strong> ${r.totalEquipamentos.toLocaleString("pt-BR")}</span>
            <span style="color:#15803d;"><strong>Conferidos OK:</strong> ${r.conferidosOk}</span>
            <span style="color:#b91c1c;"><strong>Divergentes:</strong> ${r.divergentes}</span>
            <span><strong>Usuários ativos:</strong> ${r.totalUsuarios}</span>
          </div>
          ${
            ehSuper && r.ativa
              ? `<div style="margin-top: 10px;">
                  <button type="button" class="botao botao-primario botao-pequeno" data-abrir-regional="${r.id}">
                    ${r.id === ativaId ? "Ir para esta Regional" : "Abrir esta Regional"}
                  </button>
                </div>`
              : ""
          }
        </div>
      `
        )
        .join("");
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  async _carregarRegionais() {
    if (!this.estado.ehSuperAdmin()) return;
    try {
      const lista = await this.regionalServico.listarRegionaisAcessiveis();
      this.estado.definirRegionais(lista);
      this._popularSelectsRegionais();

      const el = obterElemento("admin-lista-regionais");
      if (lista.length === 0) {
        el.innerHTML = `<div class="estado-vazio">Nenhuma regional cadastrada.</div>`;
        return;
      }

      el.innerHTML = lista
        .map(
          (r) => `
        <div class="item-equipamento" style="cursor:default;">
          <div class="item-equipamento-topo">
            <div>
              <span class="etiqueta-patrimonio" style="font-size: 0.85rem;">${escaparHtml(r.codigo)}</span>
              <strong style="margin-left: 8px;">${escaparHtml(r.nome)}</strong>
            </div>
            <span class="selo ${r.ativa ? "selo-ok" : "selo-perigo"}">${r.ativa ? "Ativa" : "Inativa"}</span>
          </div>
          <div class="item-equipamento-meta">
            <span><strong>Entidade GLPI:</strong> ${escaparHtml(r.entidadeGlpi || "Não definida")}</span>
          </div>
          <div style="margin-top: 8px;">
            <button type="button" class="botao botao-contorno botao-pequeno" data-editar-regional="${r.id}">Editar Regional</button>
          </div>
        </div>
      `
        )
        .join("");
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  async _carregarUsuarios() {
    try {
      const filtroReg = this.estado.ehSuperAdmin()
        ? obterElemento("admin-filtro-regional-usuarios").value || null
        : this.estado.usuarioAtual.regionalId;
      const usuarios = await this.usuarioServico.listarUsuarios(filtroReg);
      this._usuariosCache = usuarios;

      const el = obterElemento("admin-lista-usuarios");
      if (usuarios.length === 0) {
        el.innerHTML = `<div class="estado-vazio">Nenhum usuário encontrado para este filtro.</div>`;
        return;
      }

      const ehSuper = this.estado.ehSuperAdmin();
      el.innerHTML = usuarios
        .map((u) => {
          const podeEditar = ehSuper || !u.ehSuperAdmin;
          const classePerfil = u.ehSuperAdmin ? "selo-alerta" : u.ehAdmin ? "selo-info" : "selo-neutro";
          return `
            <div class="item-equipamento" style="cursor:default;">
              <div class="item-equipamento-topo">
                <div>
                  <strong>${escaparHtml(u.nomeCompleto)}</strong>
                  <span class="mono" style="color:#64748b; margin-left:6px;">${escaparHtml(u.email)}</span>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <span class="selo ${classePerfil}">${escaparHtml(u.rotuloPerfil)}</span>
                  <span class="selo ${u.ativo ? "selo-ok" : "selo-perigo"}">${u.ativo ? "Ativo" : "Inativo"}</span>
                </div>
              </div>
              <div class="item-equipamento-meta">
                <span><strong>Regional:</strong> ${escaparHtml(u.ehSuperAdmin ? "Todas (Super Admin)" : u.regionalNome || "—")}</span>
              </div>
              ${
                podeEditar
                  ? `<div style="margin-top:8px;">
                      <button type="button" class="botao botao-contorno botao-pequeno" data-editar-usuario="${escaparHtml(u.id)}">Editar Acesso</button>
                    </div>`
                  : ""
              }
            </div>
          `;
        })
        .join("");
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  abrirModalRegional(regional = null) {
    obterElemento("reg-id").value = regional ? regional.id : "";
    obterElemento("reg-modal-titulo").textContent = regional ? `Editar Regional (${regional.codigo})` : "Nova Regional";
    obterElemento("reg-nome").value = regional ? regional.nome : "";
    obterElemento("reg-codigo").value = regional ? regional.codigo : "";
    obterElemento("reg-entidade").value = regional ? regional.entidadeGlpi : "";
    obterElemento("reg-ativa").value = regional ? String(regional.ativa) : "true";
    obterElemento("grupo-reg-ativa").classList.toggle("oculto", !regional);
    this.modais.abrir("modal-regional");
  }

  abrirModalUsuario(usuario = null) {
    const ehSuper = this.estado.ehSuperAdmin();
    const selReg = obterElemento("usr-regional");
    selReg.innerHTML = (this.estado.regionaisDisponiveis || [])
      .map((r) => `<option value="${r.id}">${escaparHtml(r.nome)}</option>`)
      .join("");

    const regPadrao = usuario ? usuario.regionalId : this.estado.obterRegionalAtivaId();
    if (regPadrao) selReg.value = String(regPadrao);
    selReg.disabled = !ehSuper;

    const selPerfil = obterElemento("usr-perfil");
    const optSuper = selPerfil.querySelector('option[value="super_admin"]');
    if (optSuper) {
      optSuper.hidden = !ehSuper;
      optSuper.disabled = !ehSuper;
    }

    obterElemento("usr-id").value = usuario ? usuario.id : "";
    obterElemento("usr-modal-titulo").textContent = usuario
      ? `Editar Usuário (${usuario.email})`
      : "Novo Usuário";
    obterElemento("usr-nome").value = usuario ? usuario.nomeCompleto : "";
    obterElemento("usr-email").value = usuario ? usuario.email : "";
    obterElemento("usr-email").disabled = Boolean(usuario);
    selPerfil.value = usuario ? usuario.perfil : "operador";
    obterElemento("usr-ativo").value = usuario ? String(usuario.ativo) : "true";
    obterElemento("grupo-usr-ativo").classList.toggle("oculto", !usuario);
    obterElemento("grupo-usr-senha").classList.toggle("oculto", Boolean(usuario));
    obterElemento("usr-senha").value = "";
    obterElemento("usr-senha").required = !usuario;
    this.modais.abrir("modal-usuario");
  }
}
