import { GerenciadorEstado } from "./nucleo/estado.js";
import { obterConfiguracaoSupabase } from "./nucleo/configuracao.js";
import { obterElemento } from "./nucleo/utilitarios.js";

import { AutenticacaoServico } from "./servicos/AutenticacaoServico.js";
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

export class AplicacaoInventario {
  constructor() {
    this.estado = new GerenciadorEstado();
    this.modais = new GerenciadorModais();
    this.leitorCamera = new LeitorCamera(this.modais);

    this.autenticacaoServico = new AutenticacaoServico();
    this.usuarioServico = new UsuarioServico();
    this.equipamentoServico = new EquipamentoServico();
    this.movimentacaoServico = new MovimentacaoServico();
    this.conferenciaServico = new ConferenciaServico();
    this.planilhaServico = new PlanilhaServico();

    this.telaLogin = new TelaLogin({
      autenticacaoServico: this.autenticacaoServico,
      aoAutenticar: (usuario) => this.entrarNoSistema(usuario),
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
        obterElemento("input-busca-manual").value = patrimonio;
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
    });

    this.telaMovimentacoes = new TelaMovimentacoes({
      movimentacaoServico: this.movimentacaoServico,
    });

    this.telaContaUsuarios = new TelaContaUsuarios({
      estado: this.estado,
      autenticacaoServico: this.autenticacaoServico,
      usuarioServico: this.usuarioServico,
      modais: this.modais,
      aoSair: () => this.sairDoSistema(),
    });

    this._vincularNavegacao();
  }

  _vincularNavegacao() {
    document.querySelectorAll("#nav-desktop button, #nav-inferior button").forEach((btn) => {
      btn.addEventListener("click", () => this.trocarAba(btn.dataset.aba));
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
        this.entrarNoSistema(usuario);
      } else {
        await this.telaLogin.exibir();
      }
    } catch {
      await this.telaLogin.exibir();
    }
  }

  entrarNoSistema(usuario) {
    this.estado.definirUsuario(usuario);
    const splash = obterElemento("tela-carregando");
    if (splash) splash.classList.add("oculto");
    obterElemento("tela-login").classList.add("oculto");
    obterElemento("estrutura-app").classList.remove("oculto");
    obterElemento("barra-topo-usuario").textContent = `${usuario.nomeCompleto} (${usuario.rotuloPerfil})`;
    this.telaContaUsuarios.renderizarConta();
    this.trocarAba("verificacao");
  }

  sairDoSistema() {
    this.estado.limparSessao();
    this.telaLogin.exibir();
  }

  trocarAba(aba) {
    this.estado.abaAtual = aba;
    document.querySelectorAll(".visao-aba").forEach((secao) => secao.classList.add("oculto"));
    obterElemento(`aba-${aba}`).classList.remove("oculto");

    document.querySelectorAll("#nav-desktop button, #nav-inferior button").forEach((btn) => {
      btn.classList.toggle("ativo", btn.dataset.aba === aba);
    });

    if (aba === "verificacao") this.telaVerificacao.carregarPainel();
    if (aba === "equipamentos") {
      this.telaVerificacao.carregarPainel().then(() => this.telaEquipamentos.carregarLista());
    }
    if (aba === "conferencia") {
      if (this.estado.sessaoConferenciaAtivaId) {
        this.telaConferencia.abrirDetalhe(this.estado.sessaoConferenciaAtivaId);
      } else {
        this.telaConferencia.carregarSessoes();
      }
    }
    if (aba === "movimentacoes") this.telaMovimentacoes.carregar();
    if (aba === "conta") {
      this.telaContaUsuarios.renderizarConta();
      this.telaContaUsuarios.carregarUsuarios();
    }
  }
}

const app = new AplicacaoInventario();
app.iniciar();
