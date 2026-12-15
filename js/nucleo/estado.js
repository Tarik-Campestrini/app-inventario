/**
 * Centraliza o estado compartilhado da interface em memória.
 */
export class GerenciadorEstado {
  constructor() {
    this.usuarioAtual = null;
    this.abaAtual = "verificacao";
    this.localizacoes = [];
    this.tipos = [];
    this.equipamentos = [];
    this.sessaoConferenciaAtivaId = null;
    this.detalheConferenciaAtiva = null;
    this.subAbaConferencia = "pendentes";
  }

  definirUsuario(usuario) {
    this.usuarioAtual = usuario;
  }

  ehAdministrador() {
    return Boolean(this.usuarioAtual && this.usuarioAtual.perfil === "admin");
  }

  limparSessao() {
    this.usuarioAtual = null;
    this.equipamentos = [];
    this.sessaoConferenciaAtivaId = null;
    this.detalheConferenciaAtiva = null;
  }
}
