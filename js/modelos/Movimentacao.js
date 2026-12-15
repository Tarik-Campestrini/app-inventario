export class Movimentacao {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.equipamentoId = dados.equipamento_id ?? dados.equipamentoId ?? null;
    this.patrimonio = (dados.equipamento && dados.equipamento.patrimonio) || dados.patrimonio || "";
    this.equipamentoResumo = dados.equipamento
      ? [dados.equipamento.tipo, dados.equipamento.marca, dados.equipamento.modelo].filter(Boolean).join(" ").trim()
      : dados.equipamentoResumo || "";
    this.localAnterior = dados.local_anterior ?? dados.localAnterior ?? "";
    this.localNovo = dados.local_novo ?? dados.localNovo ?? "";
    this.responsavelAnterior = dados.responsavel_anterior ?? dados.responsavelAnterior ?? "";
    this.responsavelNovo = dados.responsavel_novo ?? dados.responsavelNovo ?? "";
    this.motivo = dados.motivo ?? "";
    this.usuarioId = dados.usuario_id ?? dados.usuarioId ?? null;
    this.usuarioNome = (dados.usuario && dados.usuario.nome_completo) || dados.usuarioNome || "";
    this.criadoEm = dados.criado_em ?? dados.criadoEm ?? null;
  }

  static deRegistro(registro) {
    return registro ? new Movimentacao(registro) : null;
  }
}
