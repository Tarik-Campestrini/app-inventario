export class ItemConferencia {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.sessaoId = dados.sessao_id ?? dados.sessaoId ?? null;
    this.equipamentoId = dados.equipamento_id ?? dados.equipamentoId ?? null;
    this.patrimonio = (dados.equipamento && dados.equipamento.patrimonio) || dados.patrimonio || "";
    this.numeroSerieCadastrado =
      (dados.equipamento && dados.equipamento.numero_serie) || dados.numeroSerieCadastrado || "";
    this.equipamentoResumo = dados.equipamento
      ? [dados.equipamento.tipo, dados.equipamento.marca, dados.equipamento.modelo].filter(Boolean).join(" ").trim()
      : dados.equipamentoResumo || "";
    this.localCadastrado = (dados.equipamento && dados.equipamento.localizacao) || dados.localCadastrado || "";
    this.status = dados.status ?? "ok"; // 'ok' | 'divergente'
    this.numeroSerieInformado = dados.numero_serie_informado ?? dados.numeroSerieInformado ?? "";
    this.localEncontrado = dados.local_encontrado ?? dados.localEncontrado ?? "";
    this.observacao = dados.observacao ?? "";
    this.usuarioId = dados.usuario_id ?? dados.usuarioId ?? null;
    this.usuarioNome = (dados.usuario && dados.usuario.nome_completo) || dados.usuarioNome || "";
    this.conferidoEm = dados.conferido_em ?? dados.conferidoEm ?? null;
  }

  static deRegistro(registro) {
    return registro ? new ItemConferencia(registro) : null;
  }
}
