import { buscarTodasPaginas, obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Movimentacao } from "../modelos/Movimentacao.js";

const SELECT_MOV = `
  *,
  equipamento:equipamentos(patrimonio, tipo, marca, modelo),
  usuario:usuarios(nome_completo)
`;

export class MovimentacaoServico {
  async listarMovimentacoesPaginado({ regionalId, busca = "", limite = 60 } = {}) {
    const sb = obterClienteSupabase();
    const regId = Number(regionalId);
    const termo = String(busca || "").trim().toLowerCase();

    if (!termo) {
      const { data, count, error } = await sb
        .from("movimentacoes")
        .select(SELECT_MOV, { count: "exact" })
        .eq("regional_id", regId)
        .order("criado_em", { ascending: false })
        .order("id", { ascending: false })
        .range(0, limite - 1);
      if (error) throw new Error(traduzirErroSupabase(error));
      return {
        itens: (data || []).map((r) => Movimentacao.deRegistro(r)),
        total: Number(count || 0),
      };
    }

    const { data, error } = await sb
      .from("movimentacoes")
      .select(SELECT_MOV)
      .eq("regional_id", regId)
      .order("criado_em", { ascending: false })
      .order("id", { ascending: false })
      .limit(1000);
    if (error) throw new Error(traduzirErroSupabase(error));

    const filtrados = (data || [])
      .map((r) => Movimentacao.deRegistro(r))
      .filter((m) =>
        [
          m.patrimonio,
          m.equipamentoResumo,
          m.localAnterior,
          m.localNovo,
          m.responsavelAnterior,
          m.responsavelNovo,
          m.motivo,
          m.usuarioNome,
        ]
          .join(" ")
          .toLowerCase()
          .includes(termo)
      );

    return {
      itens: filtrados.slice(0, limite),
      total: filtrados.length,
    };
  }

  async listarTodasMovimentacoes(regionalId) {
    const sb = obterClienteSupabase();
    const regId = Number(regionalId);
    try {
      const dados = await buscarTodasPaginas(() =>
        sb
          .from("movimentacoes")
          .select(SELECT_MOV)
          .eq("regional_id", regId)
          .order("criado_em", { ascending: false })
          .order("id", { ascending: false })
      );
      return dados.map((r) => Movimentacao.deRegistro(r));
    } catch (error) {
      throw new Error(traduzirErroSupabase(error));
    }
  }
}
