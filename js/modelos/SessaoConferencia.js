export class SessaoConferencia {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.nome = dados.nome ?? "";
    this.localFiltro = dados.local_filtro ?? dados.localFiltro ?? "";
    this.status = dados.status ?? "aberta"; // 'aberta' | 'concluida'
    this.observacoes = dados.observacoes ?? "";
    this.criadoPorId = dados.criado_por_id ?? dados.criadoPorId ?? null;
    this.criadoPorNome = (dados.criador && dados.criador.nome_completo) || dados.criadoPorNome || "";
    this.criadoEm = dados.criado_em ?? dados.criadoEm ?? null;
    this.concluidaEm = dados.concluida_em ?? dados.concluidaEm ?? null;

    this.totalEsperado = dados.totalEsperado ?? 0;
    this.totalConferido = dados.totalConferido ?? 0;
    this.totalOk = dados.totalOk ?? 0;
    this.totalDivergente = dados.totalDivergente ?? 0;
    this.totalPendente = dados.totalPendente ?? 0;
  }

  get percentualConcluido() {
    if (this.totalEsperado <= 0) return 0;
    return Math.min(100, Math.round(((this.totalEsperado - this.totalPendente) / this.totalEsperado) * 100));
  }

  get estaAberta() {
    return this.status === "aberta";
  }

  static deRegistro(registro) {
    return registro ? new SessaoConferencia(registro) : null;
  }
}
