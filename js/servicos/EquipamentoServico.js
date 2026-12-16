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
    .replace(/["'\\,()%*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export class EquipamentoServico {
  async obterResumoPainel(regionalId) {
    const sb = obterClienteSupabase();
    const regId = Number(regionalId);
    const [respRpc, respMov] = await Promise.all([
      sb.rpc("obter_resumo_painel", { p_regional_id: regId }),
      sb
        .from("movimentacoes")
        .select(`
          *,
          equipamento:equipamentos(patrimonio, tipo, marca, modelo),
          usuario:usuarios(nome_completo)
        `)
        .eq("regional_id", regId)
        .order("criado_em", { ascending: false })
        .limit(8),
    ]);

    if (respMov.error) throw new Error(traduzirErroSupabase(respMov.error));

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

    // Fallback multipágina filtrado pela regional
    const itens = await buscarTodasPaginas(() =>
      sb
        .from("equipamentos")
        .select("id, tipo, localizacao, status, ultima_conferencia_status")
        .eq("regional_id", regId)
        .order("id")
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
    regionalId,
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
      .eq("regional_id", Number(regionalId))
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

  async listarTodosEquipamentos(filtros = {}) {
    const sb = obterClienteSupabase();
    try {
      const dados = await buscarTodasPaginas(() => {
        let q = sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .eq("regional_id", Number(filtros.regionalId))
          .order("nome", { ascending: true })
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

  /**
   * Extrai variações válidas de número de série a partir de códigos de barras de fábrica
   * (ex.: Lenovo "SPE08ETYE", "1S11JN002FBRPE08ETYE", "SN:VA562653", QR com S/N, etc.).
   */
  extrairCandidatosSerial(codigo) {
    const bruto = String(codigo || "").trim();
    if (!bruto) return [];

    const vistos = new Set();
    const lista = [];
    const adicionar = (valor) => {
      const limpo = String(valor || "")
        .trim()
        .replace(/[^A-Za-z0-9_-]/g, "");
      if (limpo.length < 4) return;
      const chave = limpo.toUpperCase();
      if (vistos.has(chave)) return;
      vistos.add(chave);
      lista.push(limpo);
    };

    const semEspacos = bruto.replace(/\s+/g, "");
    const soAlfanum = bruto.replace(/[^A-Za-z0-9]/g, "");

    adicionar(semEspacos);
    adicionar(soAlfanum);

    // Remove prefixos explícitos de etiqueta (S/N:, SN:, SERIAL:, (S), (1S))
    const semRotulo = bruto.replace(/^\s*(?:\(?\s*(?:1s|s\/n|sn|s|serial|serie|n[º°]?\s*serie)\s*\)?[\s:=-]*)+/i, "");
    if (semRotulo && semRotulo !== bruto) {
      adicionar(semRotulo);
      adicionar(semRotulo.replace(/[^A-Za-z0-9]/g, ""));
    }

    // Etiqueta Lenovo comum: "S" + serial (ex.: SPE08ETYE -> PE08ETYE, SVA562653 -> VA562653)
    if (/^S[A-Za-z0-9]{6,}$/i.test(soAlfanum)) {
      adicionar(soAlfanum.slice(1));
    }

    // Etiqueta Lenovo "SN" + serial (ex.: SNPE08ETYE -> PE08ETYE)
    if (/^SN[A-Za-z0-9]{5,}$/i.test(soAlfanum)) {
      adicionar(soAlfanum.slice(2));
    }

    // Etiqueta Lenovo 1S (ex.: 1S11JN002FBRPE08ETYE -> últimos 8/9/10/7 caracteres)
    // e outros códigos de barras compostos de fabricante
    if (soAlfanum.length >= 10) {
      [8, 9, 10, 7, 11, 12].forEach((tam) => {
        if (soAlfanum.length > tam) {
          adicionar(soAlfanum.slice(-tam));
        }
      });
    }

    // Tokens de QR Code / etiquetas com separadores (ex.: "PN:20T8;SN:PE087EGW")
    const partes = bruto.split(/[\s;,:|/=]+/);
    for (const parte of partes) {
      const pLimpa = parte.replace(/[^A-Za-z0-9-]/g, "");
      if (pLimpa.length >= 6) {
        adicionar(pLimpa);
        if (/^S[A-Za-z0-9]{6,}$/i.test(pLimpa)) adicionar(pLimpa.slice(1));
      }
    }

    return lista.slice(0, 14);
  }

  async consultarPorCodigo(codigo, regionalId) {
    const limpo = String(codigo || "").trim();
    if (!limpo) return { encontrado: false, codigo: "", equipamento: null, movimentacoes: [], conferencias: [] };

    const sb = obterClienteSupabase();
    const regId = Number(regionalId);
    const semEspacos = limpo.replace(/\s+/g, "");
    let data = null;
    let encontradoPor = "patrimonio";

    // 1. Busca exata por patrimônio na regional ativa
    const r1 = await sb
      .from("equipamentos")
      .select(SELECT_EQUIPAMENTO)
      .eq("regional_id", regId)
      .ilike("patrimonio", limpo)
      .limit(1)
      .maybeSingle();
    if (r1.error) throw new Error(traduzirErroSupabase(r1.error));
    data = r1.data;

    // 2. Busca exata por número de série (antes de heurísticas parciais de patrimônio)
    if (!data) {
      const rSerieExata = await sb
        .from("equipamentos")
        .select(SELECT_EQUIPAMENTO)
        .eq("regional_id", regId)
        .ilike("numero_serie", limpo)
        .limit(1)
        .maybeSingle();
      if (rSerieExata.error) throw new Error(traduzirErroSupabase(rSerieExata.error));
      if (rSerieExata.data) {
        data = rSerieExata.data;
        encontradoPor = "numero_serie";
      }
    }

    // 3. Prefixo + número de patrimônio (com/sem espaço, inclusive patrimônio duplo)
    if (!data) {
      const mPref = semEspacos.match(/^([A-Za-z]{2,8})[- ]?(\d{1,8})$/);
      if (mPref) {
        const pref = mPref[1].toUpperCase();
        const digitos = mPref[2];
        const seis = digitos.replace(/^0+/, "").padStart(6, "0");
        const padroes = [`%${pref} ${seis}%`, `%${pref}${seis}%`, `%${pref} ${digitos}%`, `%${pref}${digitos}%`];
        const r2 = await sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .eq("regional_id", regId)
          .or(padroes.map((p) => `patrimonio.ilike.${p}`).join(","))
          .limit(1)
          .maybeSingle();
        if (r2.error) throw new Error(traduzirErroSupabase(r2.error));
        data = r2.data;
      }
    }

    // 4. Etiqueta antiga SDR (só números)
    if (!data && /^\d{1,8}$/.test(semEspacos)) {
      const seisDigitos = semEspacos.replace(/^0+/, "").padStart(6, "0");
      const candidatos = [`%SDR ${seisDigitos}%`, `%SDR${seisDigitos}%`, `%SDR ${semEspacos}%`, `%SDR${semEspacos}%`];
      const r3 = await sb
        .from("equipamentos")
        .select(SELECT_EQUIPAMENTO)
        .eq("regional_id", regId)
        .or(candidatos.map((c) => `patrimonio.ilike.${c}`).join(","))
        .limit(1)
        .maybeSingle();
      if (r3.error) throw new Error(traduzirErroSupabase(r3.error));
      data = r3.data;

      if (!data) {
        const r3b = await sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .eq("regional_id", regId)
          .ilike("patrimonio", `%${seisDigitos}%`)
          .limit(1)
          .maybeSingle();
        if (r3b.error) throw new Error(traduzirErroSupabase(r3b.error));
        data = r3b.data;
      }
    }

    // 5. Busca inteligente por número de série (remove prefixos de fábrica como S, SN, S/N, 1S... Lenovo/Dell/HP)
    if (!data) {
      const candidatosSerie = this.extrairCandidatosSerial(limpo);
      if (candidatosSerie.length > 0) {
        const rSerieVar = await sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .eq("regional_id", regId)
          .or(candidatosSerie.map((c) => `numero_serie.ilike.${c}`).join(","))
          .limit(1)
          .maybeSingle();
        if (rSerieVar.error) throw new Error(traduzirErroSupabase(rSerieVar.error));
        if (rSerieVar.data) {
          data = rSerieVar.data;
          encontradoPor = "numero_serie";
        }
      }
    }

    // 6. Busca por Nome / Hostname
    if (!data) {
      const rNome = await sb
        .from("equipamentos")
        .select(SELECT_EQUIPAMENTO)
        .eq("regional_id", regId)
        .ilike("nome", limpo)
        .limit(1)
        .maybeSingle();
      if (rNome.error) throw new Error(traduzirErroSupabase(rNome.error));
      if (rNome.data) {
        data = rNome.data;
        encontradoPor = "nome";
      }
    }

    // 7. Fallback parcial seguro por número de série (ex.: leitura sem prefixo ou parte do serial)
    if (!data) {
      const serieParcial = sanitizarTermoOr(semEspacos);
      if (serieParcial.length >= 5) {
        const rSerieParcial = await sb
          .from("equipamentos")
          .select(SELECT_EQUIPAMENTO)
          .eq("regional_id", regId)
          .ilike("numero_serie", `%${serieParcial}%`)
          .limit(1)
          .maybeSingle();
        if (rSerieParcial.error) throw new Error(traduzirErroSupabase(rSerieParcial.error));
        if (rSerieParcial.data) {
          data = rSerieParcial.data;
          encontradoPor = "numero_serie";
        }
      }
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

  async criarEquipamento(dados, usuarioId, regionalId) {
    const sb = obterClienteSupabase();
    const modelo = new Equipamento(dados);
    if (!modelo.patrimonio) throw new Error("O código de patrimônio é obrigatório.");

    const { data, error } = await sb
      .from("equipamentos")
      .insert({ ...modelo.paraBanco(regionalId), criado_por_id: usuarioId })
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
      .update(modelo.paraBanco(atual.regional_id))
      .eq("id", id)
      .select(SELECT_EQUIPAMENTO)
      .single();
    if (erroSalvar) throw new Error(traduzirErroSupabase(erroSalvar));

    if (modelo.localizacao !== (atual.localizacao || "") || modelo.responsavel !== (atual.responsavel || "")) {
      await sb.from("movimentacoes").insert({
        regional_id: atual.regional_id,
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
      regional_id: atual.regional_id,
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

  /**
   * Limpeza administrativa por categoria dentro de uma regional específica (protegida por RLS).
   */
  async limparPorCategoria(regionalId, categoria) {
    const sb = obterClienteSupabase();
    let consulta = sb.from("equipamentos").delete({ count: "exact" }).eq("regional_id", Number(regionalId));
    if (categoria === "__COMPUTADORES__") {
      consulta = consulta.in("tipo", ["Desktop", "Notebook", "Mini PC"]);
    } else if (categoria && categoria !== "__TODOS__") {
      consulta = consulta.eq("tipo", categoria);
    }
    const { count, error } = await consulta;
    if (error) throw new Error(traduzirErroSupabase(error));
    return Number(count || 0);
  }
}
