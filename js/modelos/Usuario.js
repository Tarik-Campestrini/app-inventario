export class Usuario {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.email = dados.email ?? "";
    this.nomeCompleto = dados.nome_completo ?? dados.nomeCompleto ?? "";
    this.perfil = dados.perfil ?? "operador"; // 'super_admin' | 'admin' | 'operador'
    this.regionalId =
      dados.regional_id !== undefined && dados.regional_id !== null
        ? Number(dados.regional_id)
        : dados.regionalId !== undefined && dados.regionalId !== null
        ? Number(dados.regionalId)
        : null;
    this.regionalNome = (dados.regional && dados.regional.nome) || dados.regionalNome || "";
    this.ativo = dados.ativo !== undefined ? Boolean(dados.ativo) : true;
    this.criadoEm = dados.criado_em ?? dados.criadoEm ?? null;
  }

  get ehSuperAdmin() {
    return this.perfil === "super_admin";
  }

  get ehAdmin() {
    return this.perfil === "super_admin" || this.perfil === "admin";
  }

  get rotuloPerfil() {
    if (this.perfil === "super_admin") return "Super Admin";
    if (this.perfil === "admin") return "Admin Regional";
    return "Operador";
  }

  static deRegistro(registro) {
    return registro ? new Usuario(registro) : null;
  }
}
