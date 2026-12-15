import { obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Movimentacao } from "../modelos/Movimentacao.js";

export class MovimentacaoServico {
  async listarMovimentacoes(busca = "", limite = 200) {
    const sb = obterClienteSupabase();
    const { data, error } = await sb
      .from("movimentacoes")
      .select(`
        *,
        equipamento:equipamentos(patrimonio, tipo, marca, modelo),
        usuario:usuarios(nome_completo)
      `)
      .order("criado_em", { ascending: false })
      .limit(limite);

    if (error) throw new Error(traduzirErroSupabase(error));

    let lista = (data || []).map((r) => Movimentacao.deRegistro(r));
    if (busca && busca.trim()) {
      const termo = busca.trim().toLowerCase();
      lista = lista.filter((m) =>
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
    }
    return lista;
  }
}
