export class Equipamento {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.patrimonio = String(dados.patrimonio ?? "").trim();
    this.numeroSerie = String(dados.numero_serie ?? dados.numeroSerie ?? "").trim();
    this.tipo = String(dados.tipo ?? "Outro").trim() || "Outro";
    this.marca = String(dados.marca ?? "").trim();
    this.modelo = String(dados.modelo ?? "").trim();
    this.localizacao = String(dados.localizacao ?? "").trim();
    this.responsavel = String(dados.responsavel ?? "").trim();
    this.status = String(dados.status ?? "Ativo").trim() || "Ativo";
    this.observacoes = String(dados.observacoes ?? "").trim();

    this.ultimaConferenciaEm = dados.ultima_conferencia_em ?? dados.ultimaConferenciaEm ?? null;
    this.ultimaConferenciaStatus = dados.ultima_conferencia_status ?? dados.ultimaConferenciaStatus ?? null;
    this.ultimaConferenciaPorId = dados.ultima_conferencia_por_id ?? dados.ultimaConferenciaPorId ?? null;
    this.ultimaConferenciaPorNome =
      (dados.conferido_por && dados.conferido_por.nome_completo) ||
      dados.ultimaConferenciaPorNome ||
      "";
    this.criadoEm = dados.criado_em ?? dados.criadoEm ?? null;
    this.atualizadoEm = dados.atualizado_em ?? dados.atualizadoEm ?? null;
  }

  get resumo() {
    return [this.tipo, this.marca, this.modelo].filter(Boolean).join(" ").trim();
  }

  paraBanco() {
    return {
      patrimonio: this.patrimonio,
      numero_serie: this.numeroSerie,
      tipo: this.tipo,
      marca: this.marca,
      modelo: this.modelo,
      localizacao: this.localizacao,
      responsavel: this.responsavel,
      status: this.status,
      observacoes: this.observacoes,
    };
  }

  static deRegistro(registro) {
    return registro ? new Equipamento(registro) : null;
  }
}
