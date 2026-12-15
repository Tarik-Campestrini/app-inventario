export class Usuario {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.email = dados.email ?? "";
    this.nomeCompleto = dados.nome_completo ?? dados.nomeCompleto ?? "";
    this.perfil = dados.perfil ?? "operador"; // 'admin' | 'operador'
    this.ativo = dados.ativo !== undefined ? Boolean(dados.ativo) : true;
    this.criadoEm = dados.criado_em ?? dados.criadoEm ?? null;
  }

  get ehAdmin() {
    return this.perfil === "admin";
  }

  get rotuloPerfil() {
    return this.ehAdmin ? "Administrador" : "Operador";
  }

  static deRegistro(registro) {
    return registro ? new Usuario(registro) : null;
  }
}
