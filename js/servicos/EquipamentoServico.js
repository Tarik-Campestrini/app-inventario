import { buscarTodasPaginas, obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Equipamento } from "../modelos/Equipamento.js";
import { Movimentacao } from "../modelos/Movimentacao.js";
import { ItemConferencia } from "../modelos/ItemConferencia.js";

const SELECT_EQUIPAMENTO = `
  *,
  conferido_por:usuarios!equipamentos_ultima_conferencia_por_id_fkey(nome_completo)
`;

function sanitizarTermoOr(texto) {
  return String(texto || "")
    .trim()
    .replace(/[,()%*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export class EquipamentoServico {
  async obterResumoPainel() {
    const sb = obterClienteSupabase();
    const [respRpc, respMov] = await Promise.all([
      sb.rpc("obter_resumo_painel"),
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

    if (respMov.error) throw new Error(traduzirErroSupabase(respMov.error));

    // Usa agregação rápida no PostgreSQL (RPC); faz fallback paginado caso o SQL novo ainda não tenha sido rodado
    if (!respRpc.error && respRpc.data) {
      const r = respRpc.data;
      return {
        totais: {
          equipamentos: Number(r.equipamentos || 0),
          conferidosOk: Number(r.conferidos_ok || 0),
          divergentes: Number(r.divergentes || 0),
          semConferencia: Number(r.sem_conferencia || 0),
        },
        localizacoes: Array.isArray(r.localizacoes) ? r.localizacoes : [],
        tipos: Array.isArray(r.tipos) ? r.tipos : [],
        movimentacoesRecentes: (respMov.data || []).map((m) => Movimentacao.deRegistro(m)),
      };
    }

    const itens = await buscarTodasPaginas(() =>
      sb.from("equipamentos").select("id, tipo, localizacao, status, ultima_conferencia_status").order("id")
    );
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
      totais: { equipamentos: total, conferidosOk, divergentes, semConferencia },
      localizacoes,
      tipos,
      movimentacoesRecentes: (respMov.data || []).map((m) => Movimentacao.deRegistro(m)),
    };
  }

  async listarEquipamentosPaginado({
    busca = "",
    tipo = "",
    localizacao = "",
    status = "",
    pagina = 1,
    tamanhoPagina = 50,
  } = {}) {
    const sb = obterClienteSupabase();
    const pagAtual = Math.max(1, Number(pagina) || 1);
    const inicio = (pagAtual - 1) * tamanhoPagina;
    const fim = inicio + tamanhoPagina - 1;

    let consulta = sb
      .from("equipamentos")
      .select(SELECT_EQUIPAMENTO, { count: "exact" })
      .order("atualizado_em", { ascending: false })
      .order("id", { ascending: false });

    if (tipo) consulta = consulta.eq("tipo", tipo);
    if (localizacao) consulta = consulta.eq("localizacao", localizacao);
    if (status) consulta = consulta.eq("status", status);

    const termo = sanitizarTermoOr(busca);
    if (termo) {
      const padrao = `%${termo}%`;
      consulta = consulta.or(
        [
          `nome.ilike.${padrao}`,
          `entidade.ilike.${padrao}`,
          `patrimonio.ilike.${padrao}`,
          `numero_serie.ilike.${padrao}`,
          `tipo.ilike.${padrao}`,
          `marca.ilike.${padrao}`,
          `modelo.ilike.${padrao}`,
          `localizacao.ilike.${padrao}`,
          `responsavel.ilike.${padrao}`,
          `conectividade_ip.ilike.${padrao}`,
        ].join(",")
      );
    }

    const { data, count, error } = await consulta.range(inicio, fim);
    if (error) throw new Error(traduzirErroSupabase(error));

    const total = Number(count || 0);
    const totalPaginas = Math.max(1, Math.ceil(total / tamanhoPagina));

    return {
      itens: (data || []).map((r) => Equipamento.deRegistro(r)),
      total,
      pagina: pagAtual,
      tamanhoPagina,
      totalPaginas,
    };
  }

  /**
   * Busca TODOS os equipamentos em lotes de 1.000 (opcionalmente filtrados por tipo/localização),
   * sem corte de 1.000 linhas — ideal para exportação por categoria GLPI e importação.
   */
  async listarTodosEquipamentos(filtros = {}) {
    const sb = obterClienteSupabase();
    try {
      const dados = await buscarTodasPaginas(() => {
        let q = sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .order("patrimonio", { ascending: true })
          .order("id");
        if (filtros.tipo === "__COMPUTADORES__") {
          q = q.in("tipo", ["Desktop", "Notebook", "Mini PC"]);
        } else if (filtros.tipo) {
          q = q.eq("tipo", filtros.tipo);
        }
        if (filtros.localizacao) {
          q = q.eq("localizacao", filtros.localizacao);
        }
        return q;
      });
      return dados.map((r) => Equipamento.deRegistro(r));
    } catch (error) {
      throw new Error(traduzirErroSupabase(error));
    }
  }

  async consultarPorCodigo(codigo) {
    const limpo = String(codigo || "").trim();
    if (!limpo) return { encontrado: false, codigo: "", equipamento: null, movimentacoes: [], conferencias: [] };

    const sb = obterClienteSupabase();
    const semEspacos = limpo.replace(/\s+/g, "");
    let data = null;
    let encontradoPor = "patrimonio";

    // 1. Busca exata (case-insensitive) por patrimônio
    const r1 = await sb
      .from("equipamentos")
      .select(SELECT_EQUIPAMENTO)
      .ilike("patrimonio", limpo)
      .limit(1)
      .maybeSingle();
    if (r1.error) throw new Error(traduzirErroSupabase(r1.error));
    data = r1.data;

    // 2. Etiqueta com prefixo + número (ex.: "SGRI016669" <-> "SGRI 016669", inclusive em patrimônio duplo "SDR 002077 SGRI 016669")
    if (!data) {
      const mPref = semEspacos.match(/^([A-Za-z]{2,8})[- ]?(\d{1,8})$/);
      if (mPref) {
        const pref = mPref[1].toUpperCase();
        const digitos = mPref[2];
        const seis = digitos.replace(/^0+/, "").padStart(6, "0");
        const padroes = [
          `%${pref} ${seis}%`,
          `%${pref}${seis}%`,
          `%${pref} ${digitos}%`,
          `%${pref}${digitos}%`,
        ];
        const r2 = await sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .or(padroes.map((p) => `patrimonio.ilike.${p}`).join(","))
          .limit(1)
          .maybeSingle();
        if (r2.error) throw new Error(traduzirErroSupabase(r2.error));
        data = r2.data;
      }
    }

    // 3. Etiqueta antiga SDR (só números, ex.: "002077" ou "2077" -> acha "SDR 002077" ou "SDR 002077 SGRI 016669")
    if (!data && /^\d{1,8}$/.test(semEspacos)) {
      const seisDigitos = semEspacos.replace(/^0+/, "").padStart(6, "0");
      const candidatos = [
        `%SDR ${seisDigitos}%`,
        `%SDR${seisDigitos}%`,
        `%SDR ${semEspacos}%`,
        `%SDR${semEspacos}%`,
      ];
      const r3 = await sb
        .from("equipamentos")
        .select(SELECT_EQUIPAMENTO)
        .or(candidatos.map((c) => `patrimonio.ilike.${c}`).join(","))
        .limit(1)
        .maybeSingle();
      if (r3.error) throw new Error(traduzirErroSupabase(r3.error));
      data = r3.data;

      if (!data) {
        const r3b = await sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .ilike("patrimonio", `%${seisDigitos}%`)
          .limit(1)
          .maybeSingle();
        if (r3b.error) throw new Error(traduzirErroSupabase(r3b.error));
        data = r3b.data;
      }
    }

    // 4. Busca por Hostname / Nome GLPI (ex.: WKSREGISTRO002, NBKREGISTRO001)
    if (!data) {
      const rNome = await sb
        .from("equipamentos")
        .select(SELECT_EQUIPAMENTO)
        .ilike("nome", limpo)
        .limit(1)
        .maybeSingle();
      if (rNome.error) throw new Error(traduzirErroSupabase(rNome.error));
      if (rNome.data) {
        data = rNome.data;
        encontradoPor = "nome";
      }
    }

    // 5. Fallback: busca por número de série (ex.: PE087EGW)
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

  async inserirEmLote(registrosBanco) {
    if (!registrosBanco.length) return [];
    const sb = obterClienteSupabase();
    const { data, error } = await sb.from("equipamentos").insert(registrosBanco).select("id, patrimonio");
    if (error) throw new Error(traduzirErroSupabase(error));
    return data || [];
  }

  async registrarMovimentacoesEmLote(movimentacoesBanco) {
    if (!movimentacoesBanco.length) return;
    const sb = obterClienteSupabase();
    const { error } = await sb.from("movimentacoes").insert(movimentacoesBanco);
    if (error) throw new Error(traduzirErroSupabase(error));
  }

  async atualizarCamposSemHistorico(id, camposBanco) {
    const sb = obterClienteSupabase();
    const { error } = await sb.from("equipamentos").update(camposBanco).eq("id", id);
    if (error) throw new Error(traduzirErroSupabase(error));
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
