export class Equipamento {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.regionalId =
      dados.regional_id !== undefined && dados.regional_id !== null
        ? Number(dados.regional_id)
        : dados.regionalId !== undefined && dados.regionalId !== null
        ? Number(dados.regionalId)
        : null;
    this.nome = String(dados.nome ?? "").trim();
    this.entidade = String(dados.entidade ?? "").trim();
    this.patrimonio = String(dados.patrimonio ?? "").trim();
    this.numeroSerie = String(dados.numero_serie ?? dados.numeroSerie ?? "").trim();
    this.tipo = String(dados.tipo ?? "Outro").trim() || "Outro";
    this.marca = String(dados.marca ?? "").trim();
    this.modelo = String(dados.modelo ?? "").trim();
    this.localizacao = String(dados.localizacao ?? "").trim();
    this.responsavel = String(dados.responsavel ?? "").trim();
    this.status = String(dados.status ?? "Em Uso").trim() || "Em Uso";
    this.rede = String(dados.rede ?? "").trim();
    this.conectividadeIp = String(dados.conectividade_ip ?? dados.conectividadeIp ?? "").trim();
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

  /**
   * Retorna os IPs separados em array, colocando IPv4 primeiro para leitura rápida.
   */
  get listaIps() {
    if (!this.conectividadeIp) return [];
    const itens = this.conectividadeIp
      .split(/[\r\n,;|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const unicos = [...new Set(itens)];
    return unicos.sort((a, b) => {
      const aV4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(a) ? 0 : 1;
      const bV4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(b) ? 0 : 1;
      return aV4 - bV4;
    });
  }

  get ipv4Principal() {
    return this.listaIps.find((ip) => /^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) || this.listaIps[0] || "";
  }

  paraBanco(regionalIdOpcional = null) {
    const regId = regionalIdOpcional ?? this.regionalId;
    const base = {
      nome: this.nome,
      entidade: this.entidade,
      patrimonio: this.patrimonio,
      numero_serie: this.numeroSerie,
      tipo: this.tipo,
      marca: this.marca,
      modelo: this.modelo,
      localizacao: this.localizacao,
      responsavel: this.responsavel,
      status: this.status,
      rede: this.rede,
      conectividade_ip: this.conectividadeIp,
      observacoes: this.observacoes,
    };
    if (regId !== null && regId !== undefined) {
      base.regional_id = Number(regId);
    }
    return base;
  }

  static deRegistro(registro) {
    return registro ? new Equipamento(registro) : null;
  }
}
