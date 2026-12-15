export class Regional {
  constructor(dados = {}) {
    this.id = dados.id !== undefined && dados.id !== null ? Number(dados.id) : null;
    this.nome = String(dados.nome ?? "").trim();
    this.codigo = String(dados.codigo ?? "").trim().toUpperCase();
    this.entidadeGlpi = String(dados.entidade_glpi ?? dados.entidadeGlpi ?? "").trim();
    this.ativa = dados.ativa !== undefined ? Boolean(dados.ativa) : true;
    this.criadoEm = dados.criado_em ?? dados.criadoEm ?? null;

    // Campos opcionais de resumo no Painel Admin
    this.totalEquipamentos = Number(dados.total_equipamentos ?? dados.totalEquipamentos ?? 0);
    this.conferidosOk = Number(dados.conferidos_ok ?? dados.conferidosOk ?? 0);
    this.divergentes = Number(dados.divergentes ?? 0);
    this.totalUsuarios = Number(dados.total_usuarios ?? dados.totalUsuarios ?? 0);
  }

  static deRegistro(registro) {
    return registro ? new Regional(registro) : null;
  }
}
