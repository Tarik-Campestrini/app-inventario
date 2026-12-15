import { escaparHtml, exibirAviso, obterElemento } from "../nucleo/utilitarios.js";

export class TelaContaUsuarios {
  constructor({ estado, autenticacaoServico, usuarioServico, modais, aoSair }) {
    this.estado = estado;
    this.autenticacaoServico = autenticacaoServico;
    this.usuarioServico = usuarioServico;
    this.modais = modais;
    this.aoSair = aoSair;
    this._usuariosCache = [];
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

    obterElemento("btn-novo-usuario").addEventListener("click", () => this.abrirModalUsuario(null));

    obterElemento("form-usuario").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = obterElemento("usr-id").value;
      try {
        if (id) {
          if (id === this.estado.usuarioAtual.id && obterElemento("usr-ativo").value === "false") {
            throw new Error("Você não pode desativar seu próprio usuário.");
          }
          if (id === this.estado.usuarioAtual.id && obterElemento("usr-perfil").value !== "admin") {
            throw new Error("Você não pode remover sua própria permissão de Administrador.");
          }
          await this.usuarioServico.atualizarUsuario(id, {
            nomeCompleto: obterElemento("usr-nome").value,
            perfil: obterElemento("usr-perfil").value,
            ativo: obterElemento("usr-ativo").value === "true",
          });
          exibirAviso("Usuário atualizado!", "sucesso");
        } else {
          await this.usuarioServico.criarUsuario({
            nomeCompleto: obterElemento("usr-nome").value,
            email: obterElemento("usr-email").value,
            senha: obterElemento("usr-senha").value,
            perfil: obterElemento("usr-perfil").value,
          });
          exibirAviso("Usuário criado com sucesso!", "sucesso");
        }
        this.modais.fechar("modal-usuario");
        await this.carregarUsuarios();
      } catch (err) {
        exibirAviso(err.message, "erro");
      }
    });
  }

  renderizarConta() {
    const u = this.estado.usuarioAtual;
    if (!u) return;
    obterElemento("info-conta").innerHTML = `
      <div class="bloco-info"><span>Nome</span><strong>${escaparHtml(u.nomeCompleto)}</strong></div>
      <div class="bloco-info"><span>E-mail</span><strong class="mono">${escaparHtml(u.email)}</strong></div>
      <div class="bloco-info"><span>Perfil</span><strong>${escaparHtml(u.rotuloPerfil)}</strong></div>
      <div class="bloco-info"><span>Situação</span><strong>${u.ativo ? "Ativo" : "Inativo"}</strong></div>
    `;
    obterElemento("cartao-usuarios-admin").classList.toggle("oculto", !u.ehAdmin);
  }

  async carregarUsuarios() {
    if (!this.estado.ehAdministrador()) return;
    try {
      const usuarios = await this.usuarioServico.listarUsuarios();
      this._usuariosCache = usuarios;
      const lista = obterElemento("lista-usuarios");
      lista.innerHTML = usuarios
        .map(
          (u) => `
        <div class="item-equipamento" style="cursor:default;">
          <div class="item-equipamento-topo">
            <div>
              <strong>${escaparHtml(u.nomeCompleto)}</strong>
              <span class="mono" style="color:#64748b; margin-left:6px;">${escaparHtml(u.email)}</span>
            </div>
            <div style="display:flex; gap:6px;">
              <span class="selo ${u.ehAdmin ? "selo-info" : "selo-neutro"}">${escaparHtml(u.rotuloPerfil)}</span>
              <span class="selo ${u.ativo ? "selo-ok" : "selo-perigo"}">${u.ativo ? "Ativo" : "Inativo"}</span>
            </div>
          </div>
          <div style="margin-top:8px;">
            <button class="botao botao-contorno botao-pequeno" data-editar-usuario="${escaparHtml(u.id)}">Editar Perfil / Situação</button>
          </div>
        </div>
      `
        )
        .join("");

      lista.querySelectorAll("[data-editar-usuario]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const alvo = this._usuariosCache.find((x) => x.id === btn.dataset.editarUsuario);
          if (alvo) this.abrirModalUsuario(alvo);
        });
      });
    } catch (err) {
      exibirAviso(err.message, "erro");
    }
  }

  abrirModalUsuario(usuario = null) {
    obterElemento("usr-id").value = usuario ? usuario.id : "";
    obterElemento("usr-modal-titulo").textContent = usuario
      ? `Editar Usuário (${usuario.email})`
      : "Novo Usuário";
    obterElemento("usr-nome").value = usuario ? usuario.nomeCompleto : "";
    obterElemento("usr-email").value = usuario ? usuario.email : "";
    obterElemento("usr-email").disabled = Boolean(usuario);
    obterElemento("usr-perfil").value = usuario ? usuario.perfil : "operador";
    obterElemento("usr-ativo").value = usuario ? String(usuario.ativo) : "true";
    obterElemento("grupo-usr-ativo").classList.toggle("oculto", !usuario);
    obterElemento("grupo-usr-senha").classList.toggle("oculto", Boolean(usuario));
    obterElemento("usr-senha").value = "";
    obterElemento("usr-senha").required = !usuario;
    this.modais.abrir("modal-usuario");
  }
}
