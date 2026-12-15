import { escaparHtml, exibirAviso, obterElemento } from "../nucleo/utilitarios.js";

const CAMPOS_MAPEAMENTO = [
  "nome",
  "entidade",
  "patrimonio",
  "numeroPatrimonio",
  "numeroSerie",
  "tipo",
  "marca",
  "modelo",
  "localizacao",
  "responsavel",
  "status",
  "conectividadeIp",
  "rede",
  "observacoes",
];

/**
 * Controla o Assistente Inteligente de Importação de Planilhas (Excel / CSV):
 * detecção automática de abas/cabeçalho, desmembramento de CPU + Monitores na mesma linha,
 * junção de Prefixo + Número, mapeamento visual, limpeza automática e prévia.
 */
export class AssistenteImportacao {
  constructor({ estado, planilhaServico, equipamentoServico, aoConcluirImportacao }) {
    this.estado = estado;
    this.planilhaServico = planilhaServico;
    this.equipamentoServico = equipamentoServico;
    this.aoConcluirImportacao = aoConcluirImportacao;

    this.arquivoCarregado = null;
    this.ultimaAnalise = null;
    this.ultimosDadosLimpos = null;

    this._vincularEventos();
  }

  _vincularEventos() {
    obterElemento("importacao-arquivo").addEventListener("change", async (e) => {
      const arquivo = e.target.files && e.target.files[0];
      obterElemento("importacao-resultado").classList.add("oculto");
      if (!arquivo) {
        this.resetar(false);
        return;
      }
      try {
        this.arquivoCarregado = await this.planilhaServico.carregarArquivoParaAnalise(arquivo);
        this._popularAbas();
        this._analisarAbaAtual(null);
        obterElemento("bloco-assistente-importacao").classList.remove("oculto");
      } catch (err) {
        this.resetar(false);
        exibirAviso(`Erro ao ler arquivo: ${err.message}`, "erro");
      }
    });

    obterElemento("imp-aba").addEventListener("change", () => {
      this._analisarAbaAtual(null);
    });

    obterElemento("imp-linha-cabecalho").addEventListener("change", () => {
      const linha = Math.max(1, Number(obterElemento("imp-linha-cabecalho").value) || 1);
      this._analisarAbaAtual(linha);
    });

    const controlesRecalculo = [
      "imp-todas-abas",
      "imp-desmembrar-multi",
      "imp-provisorio-sem-pat",
      "imp-extrair-tipo-marca",
      "imp-padronizar-textos",
      "imp-extras-obs",
      ...CAMPOS_MAPEAMENTO.map((c) => `map-${c}`),
    ];
    controlesRecalculo.forEach((id) => {
      obterElemento(id).addEventListener("change", () => this._atualizarPrevia());
    });

    obterElemento("btn-baixar-limpa").addEventListener("click", () => {
      if (!this.ultimosDadosLimpos || this.ultimosDadosLimpos.registrosValidos.length === 0) {
        exibirAviso("Nenhum equipamento válido pronto para exportar.", "alerta");
        return;
      }
      try {
        this.planilhaServico.exportarRegistrosLimposExcel(this.ultimosDadosLimpos.registrosValidos);
        exibirAviso("Planilha limpa baixada com sucesso!", "sucesso");
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });

    obterElemento("form-importar").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!this.arquivoCarregado || !this.ultimosDadosLimpos) return;

      const registros = this.ultimosDadosLimpos.registrosValidos;
      if (registros.length === 0) {
        exibirAviso("Selecione a coluna de Patrimônio correta para habilitar a importação.", "alerta");
        return;
      }

      const btn = obterElemento("btn-importar-enviar");
      btn.disabled = true;
      btn.textContent = "Iniciando importação...";

      try {
        const res = await this.planilhaServico.importarRegistrosPreparados(
          registros,
          {
            atualizarExistentes: obterElemento("importacao-atualizar").checked,
            nomeArquivo: this.arquivoCarregado.nomeArquivo,
            regionalId: this.estado.obterRegionalAtivaId(),
            entidadePadrao: (this.estado.regionalAtiva && this.estado.regionalAtiva.entidadeGlpi) || "",
          },
          this.equipamentoServico,
          this.estado.usuarioAtual.id,
          (textoProgresso) => {
            btn.textContent = textoProgresso;
          }
        );

        const caixa = obterElemento("importacao-resultado");
        caixa.classList.remove("oculto");
        caixa.innerHTML = `
          <div class="alerta alerta-info">
            <strong>Importação concluída!</strong><br/>
            Processados: <strong>${res.totalProcessado}</strong> • Criados: <strong>${res.criados}</strong> • Atualizados: <strong>${res.atualizados}</strong> • Ignorados: ${res.ignorados}
            ${res.erros.length ? `<br/><span style="color:#b91c1c;">Avisos: ${escaparHtml(res.erros.join(" | "))}</span>` : ""}
          </div>
        `;
        exibirAviso(
          `Importação concluída: ${res.criados} novo(s), ${res.atualizados} atualizado(s)${res.ignorados ? `, ${res.ignorados} ignorado(s)` : ""}!`,
          "sucesso"
        );
        if (this.aoConcluirImportacao) this.aoConcluirImportacao(res);
      } catch (err) {
        exibirAviso(err.message, "erro");
      } finally {
        btn.disabled = false;
        this._atualizarTextoBotaoConfirmar();
      }
    });
  }

  resetar(limparInput = true) {
    this.arquivoCarregado = null;
    this.ultimaAnalise = null;
    this.ultimosDadosLimpos = null;
    if (limparInput) obterElemento("importacao-arquivo").value = "";
    obterElemento("bloco-assistente-importacao").classList.add("oculto");
    obterElemento("importacao-resultado").classList.add("oculto");
    obterElemento("imp-todas-abas").checked = false;
  }

  _popularAbas() {
    const abas = this.arquivoCarregado.abas;
    const selectAba = obterElemento("imp-aba");
    selectAba.innerHTML = abas.map((nome) => `<option value="${escaparHtml(nome)}">${escaparHtml(nome)}</option>`).join("");

    // Conta quantas abas têm conteúdo real (não resumo/vazias)
    const abasValidas = abas.filter((nome) => !this.planilhaServico.ehAbaResumoOuVazia(this.arquivoCarregado.pasta, nome));
    if (abasValidas.length > 0) {
      selectAba.value = abasValidas[0];
    }

    const mostrarTodas = abas.length > 1;
    obterElemento("grupo-imp-todas-abas").classList.toggle("oculto", !mostrarTodas);
    obterElemento("imp-todas-abas").checked = abasValidas.length > 1;
  }

  _analisarAbaAtual(linhaCabecalhoManual) {
    if (!this.arquivoCarregado) return;
    const nomeAba = obterElemento("imp-aba").value;
    const analise = this.planilhaServico.analisarAba(this.arquivoCarregado.pasta, nomeAba, linhaCabecalhoManual);
    this.ultimaAnalise = analise;

    obterElemento("imp-linha-cabecalho").value = analise.linhaCabecalho;

    const opcoesHtml =
      `<option value="">— Não importar / Automático —</option>` +
      analise.colunasOrigem
        .map((col) => {
          const exemplo = col.amostra ? ` (ex: ${col.amostra})` : "";
          return `<option value="${col.indice}">${escaparHtml(col.rotulo + exemplo)}</option>`;
        })
        .join("");

    for (const campo of CAMPOS_MAPEAMENTO) {
      const sel = obterElemento(`map-${campo}`);
      sel.innerHTML = opcoesHtml;
      sel.value = analise.mapeamentoSugerido[campo] ?? "";
    }

    this._atualizarPrevia();
  }

  _obterMapeamentoAtual() {
    const mapa = {};
    for (const campo of CAMPOS_MAPEAMENTO) {
      mapa[campo] = obterElemento(`map-${campo}`).value;
    }
    return mapa;
  }

  _atualizarTextoBotaoConfirmar() {
    const btn = obterElemento("btn-importar-enviar");
    const qtd = this.ultimosDadosLimpos ? this.ultimosDadosLimpos.registrosValidos.length : 0;
    btn.disabled = qtd === 0;
    btn.textContent =
      qtd > 0
        ? `Confirmar e Importar ${qtd.toLocaleString("pt-BR")} Equipamento${qtd > 1 ? "s" : ""}`
        : "Selecione a coluna de Patrimônio";
  }

  _atualizarPrevia() {
    if (!this.arquivoCarregado) return;
    const mapeamento = this._obterMapeamentoAtual();
    const dados = this.planilhaServico.prepararDadosLimpos(this.arquivoCarregado.pasta, {
      nomeAba: obterElemento("imp-aba").value,
      todasAbas: obterElemento("imp-todas-abas").checked,
      linhaCabecalho: Math.max(1, Number(obterElemento("imp-linha-cabecalho").value) || 1),
      mapeamento,
      incluirExtrasEmObs: obterElemento("imp-extras-obs").checked,
      padronizarTextos: obterElemento("imp-padronizar-textos").checked,
      extrairTipoMarca: obterElemento("imp-extrair-tipo-marca").checked,
      desmembrarMultiEquipamentos: obterElemento("imp-desmembrar-multi").checked,
      gerarProvisorioSemPatrimonio: obterElemento("imp-provisorio-sem-pat").checked,
    });
    this.ultimosDadosLimpos = dados;

    const resumo = obterElemento("imp-resumo-previa");
    if (mapeamento.patrimonio === "" && mapeamento.numeroSerie === "") {
      resumo.className = "alerta alerta-aviso";
      resumo.innerHTML =
        "<strong>Atenção:</strong> nenhuma coluna de <strong>Patrimônio</strong> foi identificada automaticamente. Selecione acima qual coluna contém o código (ou ajuste a linha do cabeçalho).";
    } else if (dados.registrosValidos.length === 0) {
      resumo.className = "alerta alerta-aviso";
      resumo.innerHTML = `Foram lidas ${dados.totalLinhasLidas} linhas, mas <strong>nenhum equipamento válido</strong> foi encontrado. Verifique a coluna de Patrimônio ou a linha do cabeçalho.`;
    } else {
      resumo.className = "alerta alerta-info";
      const partes = [
        `<strong>${dados.registrosValidos.length.toLocaleString("pt-BR")}</strong> equipamento(s) pronto(s)`,
        `${dados.abasProcessadas} aba(s) lida(s)`,
      ];
      if (dados.equipamentosExtrasDesmembrados > 0) {
        partes.push(`${dados.equipamentosExtrasDesmembrados} monitor(es)/extras desmembrados`);
      }
      if (dados.codigosProvisoriosGerados > 0) {
        partes.push(`${dados.codigosProvisoriosGerados} código(s) provisório(s) sem patrimônio`);
      }
      if (dados.duplicadasMescladas > 0) {
        partes.push(`${dados.duplicadasMescladas} duplicado(s) mesclado(s)`);
      }
      if (dados.ignoradasSemPatrimonio > 0) {
        partes.push(`${dados.ignoradasSemPatrimonio} linha(s) ignorada(s)`);
      }
      resumo.innerHTML = `<strong>Prévia da Limpeza:</strong> ${partes.join(" • ")}`;
    }

    const corpo = obterElemento("imp-tabela-previa");
    if (dados.previa.length === 0) {
      corpo.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#64748b; padding:14px;">Sem registros válidos na prévia.</td></tr>`;
    } else {
      corpo.innerHTML = dados.previa
        .map(
          (r) => `
        <tr>
          <td class="mono">${escaparHtml(r.nome || "—")}</td>
          <td class="mono"><strong>${escaparHtml(r.patrimonio)}</strong></td>
          <td class="mono">${escaparHtml(r.numeroSerie || "—")}</td>
          <td>${escaparHtml(r.tipo)}</td>
          <td>${escaparHtml([r.marca, r.modelo].filter(Boolean).join(" ") || "—")}</td>
          <td>${escaparHtml(r.localizacao || "—")}</td>
          <td>${escaparHtml(r.responsavel || "—")}</td>
          <td>${escaparHtml(r.status)}</td>
        </tr>
      `
        )
        .join("");
    }

    this._atualizarTextoBotaoConfirmar();
  }
}
