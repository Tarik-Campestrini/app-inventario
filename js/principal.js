import { GerenciadorEstado } from "./nucleo/estado.js";
import { obterConfiguracaoSupabase } from "./nucleo/configuracao.js";
import { exibirAviso, obterElemento } from "./nucleo/utilitarios.js";

import { AutenticacaoServico } from "./servicos/AutenticacaoServico.js";
import { RegionalServico } from "./servicos/RegionalServico.js";
import { UsuarioServico } from "./servicos/UsuarioServico.js";
import { EquipamentoServico } from "./servicos/EquipamentoServico.js";
import { MovimentacaoServico } from "./servicos/MovimentacaoServico.js";
import { ConferenciaServico } from "./servicos/ConferenciaServico.js";
import { PlanilhaServico } from "./servicos/PlanilhaServico.js";

import { GerenciadorModais } from "./componentes/GerenciadorModais.js";
import { LeitorCamera } from "./componentes/LeitorCamera.js";

import { TelaLogin } from "./telas/TelaLogin.js";
import { TelaVerificacao } from "./telas/TelaVerificacao.js";
import { TelaEquipamentos } from "./telas/TelaEquipamentos.js";
import { TelaConferencia } from "./telas/TelaConferencia.js";
import { TelaMovimentacoes } from "./telas/TelaMovimentacoes.js";
import { TelaContaUsuarios } from "./telas/TelaContaUsuarios.js";
import { TelaAdmin } from "./telas/TelaAdmin.js";

export class AplicacaoInventario {
  constructor() {
    this.estado = new GerenciadorEstado();
    this.modais = new GerenciadorModais();
    this.leitorCamera = new LeitorCamera(this.modais);

    this.autenticacaoServico = new AutenticacaoServico();
    this.regionalServico = new RegionalServico();
    this.usuarioServico = new UsuarioServico();
    this.equipamentoServico = new EquipamentoServico();
    this.movimentacaoServico = new MovimentacaoServico();
    this.conferenciaServico = new ConferenciaServico();
    this.planilhaServico = new PlanilhaServico();

    this.telaLogin = new TelaLogin({
      autenticacaoServico: this.autenticacaoServico,
      regionalServico: this.regionalServico,
      aoAutenticar: ({ usuario, regionalInicialId }) => this.entrarNoSistema(usuario, regionalInicialId, false),
    });

    this.telaVerificacao = new TelaVerificacao({
      estado: this.estado,
      equipamentoServico: this.equipamentoServico,
      conferenciaServico: this.conferenciaServico,
      leitorCamera: this.leitorCamera,
      modais: this.modais,
      aoAbrirCadastro: (eq, pat) => this.telaEquipamentos.abrirModalCadastro(eq, pat),
      aoAbrirMover: (eq) => this.telaEquipamentos.abrirModalMover(eq),
      aoAtualizarGeral: () => this.telaVerificacao.carregarPainel(),
    });

    this.telaEquipamentos = new TelaEquipamentos({
      estado: this.estado,
      equipamentoServico: this.equipamentoServico,
      movimentacaoServico: this.movimentacaoServico,
      planilhaServico: this.planilhaServico,
      leitorCamera: this.leitorCamera,
      modais: this.modais,
      aoVerificarPatrimonio: (patrimonio) => {
        this.trocarAba("verificacao");
        obterElemento("input-busca-manual").value = "";
        this.telaVerificacao.consultarECarregarCartao(patrimonio, "resultado-verificacao", null);
      },
      aoAtualizarGeral: () => this.telaVerificacao.carregarPainel(),
      aoAtualizarConferenciaAtiva: (patrimonio) => {
        if (patrimonio) this.telaConferencia.consultarItemNaSessao(patrimonio);
        if (this.estado.sessaoConferenciaAtivaId) {
          this.telaConferencia.abrirDetalhe(this.estado.sessaoConferenciaAtivaId);
        }
      },
    });

    this.telaConferencia = new TelaConferencia({
      estado: this.estado,
      conferenciaServico: this.conferenciaServico,
      planilhaServico: this.planilhaServico,
      leitorCamera: this.leitorCamera,
      modais: this.modais,
      telaVerificacao: this.telaVerificacao,
      aoAtualizarGeral: () => this.telaVerificacao.carregarPainel(),
    });

    this.telaMovimentacoes = new TelaMovimentacoes({
      estado: this.estado,
      movimentacaoServico: this.movimentacaoServico,
    });

    this.telaContaUsuarios = new TelaContaUsuarios({
      estado: this.estado,
      autenticacaoServico: this.autenticacaoServico,
      aoSair: () => this.sairDoSistema(),
    });

    this.telaAdmin = new TelaAdmin({
      estado: this.estado,
      regionalServico: this.regionalServico,
      usuarioServico: this.usuarioServico,
      equipamentoServico: this.equipamentoServico,
      conferenciaServico: this.conferenciaServico,
      modais: this.modais,
      aoSelecionarRegional: (regId, irParaVerificacao) =>
        this.selecionarRegionalAtiva(regId, irParaVerificacao, true),
      aoAtualizarRegionais: () => this.recarregarRegionaisAcessiveis(),
      aoAtualizarGeral: () => this.telaVerificacao.carregarPainel(),
    });

    this._vincularNavegacao();
  }

  _vincularNavegacao() {
    document.querySelectorAll("#nav-desktop button, #nav-inferior button").forEach((btn) => {
      btn.addEventListener("click", () => this.trocarAba(btn.dataset.aba));
    });

    obterElemento("btn-sair-topo").addEventListener("click", async () => {
      await this.autenticacaoServico.sair().catch(() => {});
      this.sairDoSistema();
    });
  }

  async iniciar() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    if (!obterConfiguracaoSupabase()) {
      await this.telaLogin.exibir();
      return;
    }
    try {
      const usuario = await this.autenticacaoServico.obterUsuarioLogado();
      if (usuario) {
        await this.entrarNoSistema(usuario, null, true);
      } else {
        await this.telaLogin.exibir();
      }
    } catch {
      await this.telaLogin.exibir();
    }
  }

  async recarregarRegionaisAcessiveis() {
    const regionais = await this.regionalServico.listarRegionaisAcessiveis();
    this.estado.definirRegionais(regionais);

    const ativaAtualId = this.estado.obterRegionalAtivaId();
    const encontrada = regionais.find((r) => r.id === ativaAtualId) || regionais.find((r) => r.ativa) || regionais[0];
    if (encontrada) {
      this.estado.regionalAtiva = encontrada;
    }
    this._atualizarBarraTopo();
  }

  _atualizarBarraTopo() {
    const u = this.estado.usuarioAtual;
    if (!u) return;

    const ativa = this.estado.regionalAtiva;
    obterElemento("barra-topo-nome").textContent = u.nomeCompleto;
    obterElemento("barra-topo-regional").textContent = (ativa && ativa.nome) || u.regionalNome || "Sem Regional";
    obterElemento("barra-topo-perfil-badge").textContent = u.rotuloPerfil;
  }

  selecionarRegionalAtiva(regionalId, irParaVerificacao = false, notificar = false) {
    const alvo = (this.estado.regionaisDisponiveis || []).find((r) => r.id === Number(regionalId));
    if (!alvo) return;

    this.estado.definirRegionalAtiva(alvo);
    this._atualizarBarraTopo();

    // Limpa visualizações e filtros da regional anterior
    obterElemento("resultado-verificacao").innerHTML = "";
    obterElemento("conferencia-item-ativo").innerHTML = "";
    obterElemento("filtro-busca").value = "";
    obterElemento("filtro-tipo").value = "";
    obterElemento("filtro-local").value = "";
    obterElemento("filtro-status").value = "";
    obterElemento("busca-movimentacoes").value = "";

    this.telaContaUsuarios.renderizarConta();

    if (notificar) {
      exibirAviso(`Regional selecionada: ${alvo.nome}`, "info");
    }

    if (irParaVerificacao) {
      this.trocarAba("verificacao");
    } else {
      this.trocarAba(this.estado.abaAtual);
    }
  }

  async entrarNoSistema(usuario, regionalInicialId = null, restaurarNavegacao = false) {
    this.estado.definirUsuario(usuario);

    const regionais = await this.regionalServico.listarRegionaisAcessiveis();
    this.estado.definirRegionais(regionais);

    let regionalEscolhida = null;
    if (usuario.ehSuperAdmin) {
      const candidatas = [regionalInicialId, this.estado.obterRegionalSalvaId(), usuario.regionalId];
      for (const idCand of candidatas) {
        if (!idCand) continue;
        const achou = regionais.find((r) => r.id === Number(idCand) && r.ativa);
        if (achou) {
          regionalEscolhida = achou;
          break;
        }
      }
      if (!regionalEscolhida) {
        regionalEscolhida = regionais.find((r) => r.ativa) || regionais[0] || null;
      }
    } else {
      regionalEscolhida = regionais.find((r) => r.id === usuario.regionalId) || regionais[0] || null;
    }

    this.estado.definirRegionalAtiva(regionalEscolhida);
    this._atualizarBarraTopo();

    // Mostra ou oculta o Painel Admin na navegação
    const podeAdmin = usuario.ehAdmin;
    document.querySelectorAll('[data-aba="admin"]').forEach((btn) => {
      btn.classList.toggle("oculto", !podeAdmin);
    });
    obterElemento("nav-inferior").classList.toggle("nav-6-itens", podeAdmin);

    const splash = obterElemento("tela-carregando");
    if (splash) splash.classList.add("oculto");
    obterElemento("tela-login").classList.add("oculto");
    obterElemento("estrutura-app").classList.remove("oculto");

    this.telaContaUsuarios.renderizarConta();

    let abaInicial = "verificacao";
    if (restaurarNavegacao) {
      abaInicial = this.estado.obterAbaSalva();
      if (abaInicial === "admin" && !podeAdmin) abaInicial = "verificacao";
      if (abaInicial === "conferencia") {
        this.estado.sessaoConferenciaAtivaId = this.estado.obterSessaoConferenciaSalvaId();
      }
    } else {
      this.estado.salvarNavegacao("verificacao", null);
    }

    // Garante que tipos e localizações fiquem carregados mesmo ao restaurar direto em outra aba
    if (abaInicial !== "verificacao" && abaInicial !== "equipamentos") {
      this.telaVerificacao.carregarPainel();
    }
    this.trocarAba(abaInicial);
  }

  sairDoSistema() {
    this.estado.limparSessao();
    obterElemento("resultado-verificacao").innerHTML = "";
    obterElemento("conferencia-item-ativo").innerHTML = "";
    this.telaLogin.exibir();
  }

  trocarAba(aba) {
    if (aba === "admin" && !this.estado.ehAdministrador()) {
      aba = "verificacao";
    }
    this.estado.abaAtual = aba;
    this.estado.salvarNavegacao(aba);
    document.querySelectorAll(".visao-aba").forEach((secao) => secao.classList.add("oculto"));
    obterElemento(`aba-${aba}`).classList.remove("oculto");

    document.querySelectorAll("#nav-desktop button, #nav-inferior button").forEach((btn) => {
      btn.classList.toggle("ativo", btn.dataset.aba === aba);
    });

    if (aba === "verificacao") this.telaVerificacao.carregarPainel();
    if (aba === "equipamentos") {
      this.telaVerificacao.carregarPainel().then(() => this.telaEquipamentos.carregarLista(1));
    }
    if (aba === "conferencia") {
      if (this.estado.sessaoConferenciaAtivaId) {
        this.telaConferencia.abrirDetalhe(this.estado.sessaoConferenciaAtivaId);
      } else {
        this.telaConferencia.carregarSessoes();
      }
    }
    if (aba === "movimentacoes") this.telaMovimentacoes.carregar();
    if (aba === "admin") this.telaAdmin.carregar();
    if (aba === "conta") {
      this.telaContaUsuarios.renderizarConta();
    }
  }
}

const app = new AplicacaoInventario();
app.iniciar();
