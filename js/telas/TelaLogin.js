import {
  limparConfiguracaoLocal,
  obterConfiguracaoSupabase,
  salvarConfiguracaoLocal,
} from "../nucleo/configuracao.js";
import { reiniciarClienteSupabase } from "../nucleo/cliente_supabase.js";
import { exibirAviso, obterElemento } from "../nucleo/utilitarios.js";

export class TelaLogin {
  constructor({ autenticacaoServico, aoAutenticar }) {
    this.autenticacaoServico = autenticacaoServico;
    this.aoAutenticar = aoAutenticar;
    this.modoPrimeiroAcesso = false;
    this._vincularEventos();
  }

  _vincularEventos() {
    obterElemento("form-config-supabase").addEventListener("submit", async (e) => {
      e.preventDefault();
      this._limparErro();
      try {
        salvarConfiguracaoLocal(
          obterElemento("cfg-supabase-url").value,
          obterElemento("cfg-supabase-chave").value
        );
        reiniciarClienteSupabase();
        exibirAviso("Conexão com o Supabase salva! Verificando banco...", "sucesso");
        await this.exibir();
      } catch (err) {
        this._mostrarErro(err.message);
      }
    });

    obterElemento("btn-alterar-supabase").addEventListener("click", () => {
      limparConfiguracaoLocal();
      reiniciarClienteSupabase();
      this._mostrarPainelConfiguracao();
    });

    obterElemento("btn-alternar-primeiro-acesso").addEventListener("click", () => {
      this.modoPrimeiroAcesso = !this.modoPrimeiroAcesso;
      this._atualizarModoFormulario();
    });

    obterElemento("form-login").addEventListener("submit", async (e) => {
      e.preventDefault();
      this._limparErro();
      const botao = obterElemento("btn-entrar");
      botao.disabled = true;

      try {
        const email = obterElemento("login-email").value.trim();
        const senha = obterElemento("login-senha").value;

        let usuario;
        if (this.modoPrimeiroAcesso) {
          const nome = obterElemento("login-nome-primeiro").value.trim();
          usuario = await this.autenticacaoServico.cadastrarPrimeiroAdmin(nome, email, senha);
          exibirAviso("Administrador inicial criado com sucesso!", "sucesso");
        } else {
          usuario = await this.autenticacaoServico.entrar(email, senha);
          exibirAviso(`Bem-vindo, ${usuario.nomeCompleto}!`, "sucesso");
        }

        if (usuario) {
          this.aoAutenticar(usuario);
        }
      } catch (err) {
        this._mostrarErro(err.message);
      } finally {
        botao.disabled = false;
      }
    });
  }

  _limparErro() {
    const el = obterElemento("login-erro");
    el.textContent = "";
    el.classList.add("oculto");
  }

  _mostrarErro(mensagem) {
    const el = obterElemento("login-erro");
    el.textContent = mensagem;
    el.classList.remove("oculto");
  }

  _mostrarPainelConfiguracao() {
    obterElemento("bloco-config-supabase").classList.remove("oculto");
    obterElemento("bloco-form-login").classList.add("oculto");
  }

  _atualizarModoFormulario() {
    const campoNome = obterElemento("grupo-nome-primeiro-acesso");
    const btnEntrar = obterElemento("btn-entrar");
    const btnAlternar = obterElemento("btn-alternar-primeiro-acesso");

    campoNome.classList.toggle("oculto", !this.modoPrimeiroAcesso);
    obterElemento("login-nome-primeiro").required = this.modoPrimeiroAcesso;
    btnEntrar.textContent = this.modoPrimeiroAcesso ? "Criar Administrador e Entrar" : "Entrar";
    btnAlternar.textContent = this.modoPrimeiroAcesso
      ? "Já tenho conta — Voltar ao Login"
      : "Primeiro acesso? Criar conta de Administrador";
  }

  async exibir() {
    this._limparErro();
    const splash = obterElemento("tela-carregando");
    if (splash) splash.classList.add("oculto");
    obterElemento("estrutura-app").classList.add("oculto");
    obterElemento("tela-login").classList.remove("oculto");
    obterElemento("login-senha").value = "";

    const cfg = obterConfiguracaoSupabase();
    if (!cfg) {
      this._mostrarPainelConfiguracao();
      return;
    }

    obterElemento("bloco-config-supabase").classList.add("oculto");
    obterElemento("bloco-form-login").classList.remove("oculto");
    obterElemento("btn-alterar-supabase").classList.toggle("oculto", cfg.origem === "codigo");

    try {
      const existeUsuario = await this.autenticacaoServico.verificarExisteUsuarioCadastrado();
      this.modoPrimeiroAcesso = !existeUsuario;
      obterElemento("btn-alternar-primeiro-acesso").classList.toggle("oculto", existeUsuario);
      this._atualizarModoFormulario();
    } catch (err) {
      this._mostrarErro(
        `Não foi possível validar o banco no Supabase (${err.message}). Confirme se o arquivo banco/esquema_supabase.sql foi executado.`
      );
      this.modoPrimeiroAcesso = false;
      this._atualizarModoFormulario();
    }
  }
}
