import { escaparHtml, exibirAviso, obterElemento } from "../nucleo/utilitarios.js";

/**
 * Gerencia a aba pessoal "Conta": dados do usuário conectado, regional vinculada,
 * troca de senha própria e encerramento de sessão.
 * A gestão de usuários e regionais fica isolada no Painel Admin (TelaAdmin.js).
 */
export class TelaContaUsuarios {
  constructor({ estado, autenticacaoServico, aoSair }) {
    this.estado = estado;
    this.autenticacaoServico = autenticacaoServico;
    this.aoSair = aoSair;
    this._vincularEventos();
  }

  _vincularEventos() {
    obterElemento("btn-sair").addEventListener("click", async () => {
      await this.autenticacaoServico.sair().catch(() => {});
      this.aoSair();
    });

    obterElemento("form-alterar-senha").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nova = obterElemento("senha-nova").value;
      const confirmar = obterElemento("senha-confirmar").value;
      if (nova !== confirmar) {
        exibirAviso("As duas senhas digitadas não conferem.", "erro");
        return;
      }
      try {
        await this.autenticacaoServico.alterarMinhaSenha(nova);
        obterElemento("senha-nova").value = "";
        obterElemento("senha-confirmar").value = "";
        exibirAviso("Senha atualizada com sucesso!", "sucesso");
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });
  }

  renderizarConta() {
    const u = this.estado.usuarioAtual;
    if (!u) return;
    const regionalTexto = u.ehSuperAdmin
      ? `Todas (Ativa: ${(this.estado.regionalAtiva && this.estado.regionalAtiva.nome) || u.regionalNome || "—"})`
      : u.regionalNome || "Não vinculada";

    obterElemento("info-conta").innerHTML = `
      <div class="bloco-info"><span>Nome</span><strong>${escaparHtml(u.nomeCompleto)}</strong></div>
      <div class="bloco-info"><span>E-mail</span><strong class="mono">${escaparHtml(u.email)}</strong></div>
      <div class="bloco-info"><span>Perfil de Acesso</span><strong>${escaparHtml(u.rotuloPerfil)}</strong></div>
      <div class="bloco-info"><span>Regional</span><strong>${escaparHtml(regionalTexto)}</strong></div>
      <div class="bloco-info"><span>Situação</span><strong>${u.ativo ? "Ativo" : "Inativo"}</strong></div>
    `;
  }
}
