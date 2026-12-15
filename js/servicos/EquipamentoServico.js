import { obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Equipamento } from "../modelos/Equipamento.js";
import { Movimentacao } from "../modelos/Movimentacao.js";
import { ItemConferencia } from "../modelos/ItemConferencia.js";

const SELECT_EQUIPAMENTO = `
  *,
  conferido_por:usuarios!equipamentos_ultima_conferencia_por_id_fkey(nome_completo)
`;

export class EquipamentoServico {
  async obterResumoPainel() {
    const sb = obterClienteSupabase();
    const [respEq, respMov] = await Promise.all([
      sb
        .from("equipamentos")
        .select("id, tipo, localizacao, status, ultima_conferencia_status"),
      sb
        .from("movimentacoes")
        .select(`
          *,
          equipamento:equipamentos(patrimonio, tipo, marca, modelo),
          usuario:usuarios(nome_completo)
        `)
        .order("criado_em", { ascending: false })
        .limit(8),
    ]);

    if (respEq.error) throw new Error(traduzirErroSupabase(respEq.error));
    if (respMov.error) throw new Error(traduzirErroSupabase(respMov.error));

    const itens = respEq.data || [];
    const total = itens.length;
    const conferidosOk = itens.filter((i) => i.ultima_conferencia_status === "ok").length;
    const divergentes = itens.filter((i) => i.ultima_conferencia_status === "divergente").length;
    const semConferencia = Math.max(total - conferidosOk - divergentes, 0);

    const localizacoes = [...new Set(itens.map((i) => i.localizacao).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "pt-BR")
    );
    const tipos = [...new Set(itens.map((i) => i.tipo).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "pt-BR")
    );

    return {
      totais: {
        equipamentos: total,
        conferidosOk,
        divergentes,
        semConferencia,
      },
      localizacoes,
      tipos,
      movimentacoesRecentes: (respMov.data || []).map((m) => Movimentacao.deRegistro(m)),
    };
  }

  async listarEquipamentos(filtros = {}) {
    const sb = obterClienteSupabase();
    let consulta = sb
      .from("equipamentos")
      .select(SELECT_EQUIPAMENTO)
      .order("atualizado_em", { ascending: false });

    if (filtros.tipo) consulta = consulta.eq("tipo", filtros.tipo);
    if (filtros.localizacao) consulta = consulta.eq("localizacao", filtros.localizacao);
    if (filtros.status) consulta = consulta.eq("status", filtros.status);

    const { data, error } = await consulta;
    if (error) throw new Error(traduzirErroSupabase(error));

    let lista = (data || []).map((r) => Equipamento.deRegistro(r));
    if (filtros.busca) {
      const termo = filtros.busca.trim().toLowerCase();
      lista = lista.filter((eq) =>
        [eq.patrimonio, eq.numeroSerie, eq.tipo, eq.marca, eq.modelo, eq.localizacao, eq.responsavel]
          .join(" ")
          .toLowerCase()
          .includes(termo)
      );
    }
    return lista;
  }

  async consultarPorCodigo(codigo) {
    const limpo = String(codigo || "").trim();
    if (!limpo) return { encontrado: false, codigo: "", equipamento: null, movimentacoes: [], conferencias: [] };

    const sb = obterClienteSupabase();
    // 1. Busca exata (case-insensitive) por patrimônio
    let { data, error } = await sb
      .from("equipamentos")
      .select(SELECT_EQUIPAMENTO)
      .ilike("patrimonio", limpo)
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(traduzirErroSupabase(error));
    let encontradoPor = "patrimonio";

    // 2. Fallback: busca por número de série
    if (!data) {
      const respSerie = await sb
        .from("equipamentos")
        .select(SELECT_EQUIPAMENTO)
        .ilike("numero_serie", limpo)
        .limit(1)
        .maybeSingle();
      if (respSerie.error) throw new Error(traduzirErroSupabase(respSerie.error));
      data = respSerie.data;
      encontradoPor = "numero_serie";
    }

    if (!data) {
      return { encontrado: false, codigo: limpo, equipamento: null, movimentacoes: [], conferencias: [] };
    }

    const equipamento = Equipamento.deRegistro(data);
    const [respMovs, respConfs] = await Promise.all([
      sb
        .from("movimentacoes")
        .select(`*, equipamento:equipamentos(patrimonio, tipo, marca, modelo), usuario:usuarios(nome_completo)`)
        .eq("equipamento_id", equipamento.id)
        .order("criado_em", { ascending: false })
        .limit(15),
      sb
        .from("itens_conferencia")
        .select(
          `*, equipamento:equipamentos(patrimonio, numero_serie, tipo, marca, modelo, localizacao), usuario:usuarios(nome_completo)`
        )
        .eq("equipamento_id", equipamento.id)
        .order("conferido_em", { ascending: false })
        .limit(15),
    ]);

    return {
      encontrado: true,
      codigo: limpo,
      encontradoPor,
      equipamento,
      movimentacoes: (respMovs.data || []).map((m) => Movimentacao.deRegistro(m)),
      conferencias: (respConfs.data || []).map((c) => ItemConferencia.deRegistro(c)),
    };
  }

  async criarEquipamento(dados, usuarioId) {
    const sb = obterClienteSupabase();
    const modelo = new Equipamento(dados);
    if (!modelo.patrimonio) throw new Error("O código de patrimônio é obrigatório.");

    const { data, error } = await sb
      .from("equipamentos")
      .insert({ ...modelo.paraBanco(), criado_por_id: usuarioId })
      .select(SELECT_EQUIPAMENTO)
      .single();

    if (error) throw new Error(traduzirErroSupabase(error));
    return Equipamento.deRegistro(data);
  }

  async atualizarEquipamento(id, dados, motivoMovimentacao, usuarioId) {
    const sb = obterClienteSupabase();
    const { data: atual, error: erroAtual } = await sb
      .from("equipamentos")
      .select("*")
      .eq("id", id)
      .single();
    if (erroAtual) throw new Error(traduzirErroSupabase(erroAtual));

    const modelo = new Equipamento({ ...atual, ...dados });
    const { data: salvo, error: erroSalvar } = await sb
      .from("equipamentos")
      .update(modelo.paraBanco())
      .eq("id", id)
      .select(SELECT_EQUIPAMENTO)
      .single();
    if (erroSalvar) throw new Error(traduzirErroSupabase(erroSalvar));

    if (modelo.localizacao !== (atual.localizacao || "") || modelo.responsavel !== (atual.responsavel || "")) {
      await sb.from("movimentacoes").insert({
        equipamento_id: id,
        local_anterior: atual.localizacao || "",
        local_novo: modelo.localizacao,
        responsavel_anterior: atual.responsavel || "",
        responsavel_novo: modelo.responsavel,
        motivo: String(motivoMovimentacao || "").trim() || "Alteração de cadastro",
        usuario_id: usuarioId,
      });
    }

    return Equipamento.deRegistro(salvo);
  }

  async moverEquipamento(id, localNovo, responsavelNovo, motivo, usuarioId) {
    const sb = obterClienteSupabase();
    const { data: atual, error: erroAtual } = await sb
      .from("equipamentos")
      .select("*")
      .eq("id", id)
      .single();
    if (erroAtual) throw new Error(traduzirErroSupabase(erroAtual));

    const locLimpo = String(localNovo || "").trim();
    const respLimpo = responsavelNovo === undefined ? atual.responsavel || "" : String(responsavelNovo || "").trim();

    if (!locLimpo) throw new Error("Informe a nova localização.");
    if (locLimpo === (atual.localizacao || "") && respLimpo === (atual.responsavel || "")) {
      throw new Error("Informe um novo local ou novo responsável diferente do atual.");
    }

    const { data: salvo, error: erroUpd } = await sb
      .from("equipamentos")
      .update({ localizacao: locLimpo, responsavel: respLimpo })
      .eq("id", id)
      .select(SELECT_EQUIPAMENTO)
      .single();
    if (erroUpd) throw new Error(traduzirErroSupabase(erroUpd));

    const { error: erroMov } = await sb.from("movimentacoes").insert({
      equipamento_id: id,
      local_anterior: atual.localizacao || "",
      local_novo: locLimpo,
      responsavel_anterior: atual.responsavel || "",
      responsavel_novo: respLimpo,
      motivo: String(motivo || "").trim() || "Deslocamento de equipamento",
      usuario_id: usuarioId,
    });
    if (erroMov) throw new Error(traduzirErroSupabase(erroMov));

    return Equipamento.deRegistro(salvo);
  }

  async excluirEquipamento(id) {
    const sb = obterClienteSupabase();
    const { error } = await sb.from("equipamentos").delete().eq("id", id);
    if (error) throw new Error(traduzirErroSupabase(error));
  }
}
