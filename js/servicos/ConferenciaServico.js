import { buscarTodasPaginas, obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Equipamento } from "../modelos/Equipamento.js";
import { ItemConferencia } from "../modelos/ItemConferencia.js";
import {
  SessaoConferencia,
  equipamentoCombinaTipo,
  expandirTiposSql,
  serializarFiltrosTipo,
} from "../modelos/SessaoConferencia.js";

const FILTROS_TODOS = new Set(["", "todos", "todas", "todos os locais", "todos os ativos", "geral", "all", "*"]);

function normalizarFiltroLocal(valor) {
  const limpo = String(valor || "").trim();
  if (FILTROS_TODOS.has(limpo.toLowerCase())) return "";
  return limpo;
}

function normalizarFiltroTipo(valor) {
  return serializarFiltrosTipo(valor);
}

export class ConferenciaServico {
  async _obterEsperadosDaSessao(regionalId, localFiltro, tipoFiltro = "") {
    const sb = obterClienteSupabase();
    const filtroLocal = normalizarFiltroLocal(localFiltro);
    const tiposSql = expandirTiposSql(tipoFiltro);
    try {
      const dados = await buscarTodasPaginas(() => {
        let consulta = sb
          .from("equipamentos")
          .select("*")
          .eq("regional_id", Number(regionalId))
          .neq("status", "Baixado")
          .order("patrimonio", { ascending: true })
          .order("id", { ascending: true });
        if (filtroLocal) {
          consulta = consulta.ilike("localizacao", `%${filtroLocal}%`);
        }
        if (tiposSql && tiposSql.length > 0) {
          consulta = consulta.in("tipo", tiposSql);
        }
        return consulta;
      });
      return dados.map((r) => Equipamento.deRegistro(r));
    } catch (error) {
      throw new Error(traduzirErroSupabase(error));
    }
  }

  _calcularTotais(sessao, esperados, itens) {
    const idsEsperados = new Set(esperados.map((e) => Number(e.id)));
    const maisRecentePorEq = new Map();
    for (const item of itens) {
      const eqId = Number(item.equipamentoId);
      if (!maisRecentePorEq.has(eqId)) {
        maisRecentePorEq.set(eqId, item);
      }
    }
    const conferidosUnicos = Array.from(maisRecentePorEq.values());
    const conferidosEsperados = conferidosUnicos.filter((i) => idsEsperados.has(Number(i.equipamentoId)));
    sessao.totalEsperado = idsEsperados.size;
    sessao.totalConferido = conferidosUnicos.length;
    sessao.totalOk = conferidosUnicos.filter((i) => i.status === "ok").length;
    sessao.totalDivergente = conferidosUnicos.filter((i) => i.status === "divergente").length;
    sessao.totalPendente = Math.max(idsEsperados.size - conferidosEsperados.length, 0);
    return { maisRecentePorEq, conferidosUnicos };
  }

  async listarSessoes(regionalId) {
    const sb = obterClienteSupabase();
    const regId = Number(regionalId);
    const { data: rpcData, error: rpcError } = await sb.rpc("resumo_sessoes_conferencia", {
      p_regional_id: regId,
    });
    if (!rpcError && Array.isArray(rpcData)) {
      // Se existir alguma sessão antiga salva com texto "Todos" no filtro e 0 esperados,
      // corrige automaticamente para "" (todos os locais) e recalcula com precisão.
      const precisaRecalcular =
        rpcData.some(
          (r) => String(r.local_filtro || "").trim() !== "" && normalizarFiltroLocal(r.local_filtro) === ""
        ) ||
        (rpcData.length > 0 && !("tipo_filtro" in rpcData[0])) ||
        rpcData.some((r) => String(r.tipo_filtro || "").includes(",") && Number(r.total_esperado || 0) === 0);
      if (!precisaRecalcular) {
        return rpcData.map(
          (r) =>
            new SessaoConferencia({
              id: r.id,
              nome: r.nome,
              local_filtro: normalizarFiltroLocal(r.local_filtro),
              tipo_filtro: normalizarFiltroTipo(r.tipo_filtro),
              status: r.status,
              observacoes: r.observacoes,
              criado_por_id: r.criado_por_id,
              criadoPorNome: r.criado_por_nome,
              criado_em: r.criado_em,
              concluida_em: r.concluida_em,
              totalEsperado: Number(r.total_esperado || 0),
              totalConferido: Number(r.total_conferido || 0),
              totalOk: Number(r.total_ok || 0),
              totalDivergente: Number(r.total_divergente || 0),
              totalPendente: Number(r.total_pendente || 0),
            })
        );
      }
      // Corrige silenciosamente sessões antigas com local_filtro="Todos" no banco
      for (const r of rpcData) {
        if (String(r.local_filtro || "").trim() !== "" && normalizarFiltroLocal(r.local_filtro) === "") {
          try {
            await sb.from("sessoes_conferencia").update({ local_filtro: "" }).eq("id", r.id);
          } catch {}
        }
      }
    }

    try {
      const [respSessoes, todosItensBrutos, todosAtivosBrutos] = await Promise.all([
        sb
          .from("sessoes_conferencia")
          .select("*, criador:usuarios(nome_completo)")
          .eq("regional_id", regId)
          .order("criado_em", { ascending: false }),
        buscarTodasPaginas(() =>
          sb
            .from("itens_conferencia")
            .select("id, sessao_id, equipamento_id, status, conferido_em")
            .eq("regional_id", regId)
            .not("sessao_id", "is", null)
            .order("conferido_em", { ascending: false })
            .order("id", { ascending: false })
        ),
        buscarTodasPaginas(() =>
          sb
            .from("equipamentos")
            .select("id, tipo, localizacao, status")
            .eq("regional_id", regId)
            .neq("status", "Baixado")
            .order("id")
        ),
      ]);

      if (respSessoes.error) throw respSessoes.error;

      const todosAtivos = todosAtivosBrutos.map((e) => Equipamento.deRegistro(e));
      const todosItens = todosItensBrutos.map((i) => ItemConferencia.deRegistro(i));

      return (respSessoes.data || []).map((row) => {
        const sessao = SessaoConferencia.deRegistro(row);
        const filtroLocal = normalizarFiltroLocal(sessao.localFiltro);
        const filtroTipo = normalizarFiltroTipo(sessao.tipoFiltro);
        sessao.localFiltro = filtroLocal;
        sessao.tipoFiltro = filtroTipo;
        const esperados = todosAtivos.filter((e) => {
          const bateLocal = !filtroLocal || e.localizacao.toLowerCase().includes(filtroLocal.toLowerCase());
          const bateTipo = equipamentoCombinaTipo(e.tipo, filtroTipo);
          return bateLocal && bateTipo;
        });
        const itensDaSessao = todosItens.filter((i) => i.sessaoId === sessao.id);
        this._calcularTotais(sessao, esperados, itensDaSessao);
        return sessao;
      });
    } catch (error) {
      throw new Error(traduzirErroSupabase(error));
    }
  }

  async criarSessao({ nome, localFiltro, tipoFiltro = "", observacoes }, usuarioId, regionalId) {
    const sb = obterClienteSupabase();
    const tipoLimpo = normalizarFiltroTipo(tipoFiltro);
    const payload = {
      regional_id: Number(regionalId),
      nome: String(nome || "").trim(),
      local_filtro: normalizarFiltroLocal(localFiltro),
      tipo_filtro: tipoLimpo,
      observacoes: String(observacoes || "").trim(),
      status: "aberta",
      criado_por_id: usuarioId,
    };

    let { data, error } = await sb
      .from("sessoes_conferencia")
      .insert(payload)
      .select("*, criador:usuarios(nome_completo)")
      .single();

    // Compatibilidade caso o banco ainda não tenha rodado o ALTER TABLE da coluna tipo_filtro
    if (error && String(error.message || "").toLowerCase().includes("tipo_filtro")) {
      if (tipoLimpo) {
        throw new Error(
          "Execute o SQL de atualização da coluna 'tipo_filtro' no Supabase antes de criar conferências filtradas por tipo."
        );
      }
      delete payload.tipo_filtro;
      const fallback = await sb
        .from("sessoes_conferencia")
        .insert(payload)
        .select("*, criador:usuarios(nome_completo)")
        .single();
      data = fallback.data;
      error = fallback.error;
    }

    if (error) throw new Error(traduzirErroSupabase(error));
    return SessaoConferencia.deRegistro(data);
  }

  async obterDetalheSessao(sessaoId, regionalId) {
    const sb = obterClienteSupabase();
    const regId = Number(regionalId);
    try {
      const [respSessao, itensBrutos] = await Promise.all([
        sb
          .from("sessoes_conferencia")
          .select("*, criador:usuarios(nome_completo)")
          .eq("id", sessaoId)
          .eq("regional_id", regId)
          .single(),
        buscarTodasPaginas(() =>
          sb
            .from("itens_conferencia")
            .select(`
              *,
              equipamento:equipamentos(patrimonio, numero_serie, tipo, marca, modelo, localizacao),
              usuario:usuarios(nome_completo)
            `)
            .eq("sessao_id", sessaoId)
            .eq("regional_id", regId)
            .order("conferido_em", { ascending: false })
            .order("id", { ascending: false })
        ),
      ]);

      if (respSessao.error) throw respSessao.error;

      const sessao = SessaoConferencia.deRegistro(respSessao.data);
      sessao.localFiltro = normalizarFiltroLocal(sessao.localFiltro);
      sessao.tipoFiltro = normalizarFiltroTipo(sessao.tipoFiltro);
      const esperados = await this._obterEsperadosDaSessao(regId, sessao.localFiltro, sessao.tipoFiltro);
      const itens = itensBrutos.map((i) => ItemConferencia.deRegistro(i));
      const { maisRecentePorEq, conferidosUnicos } = this._calcularTotais(sessao, esperados, itens);

      const pendentes = esperados.filter((e) => !maisRecentePorEq.has(Number(e.id)));
      const divergentes = conferidosUnicos.filter((i) => i.status === "divergente");

      return { sessao, esperados, pendentes, conferidos: conferidosUnicos, divergentes };
    } catch (error) {
      throw new Error(traduzirErroSupabase(error));
    }
  }

  async registrarConferencia(
    {
      equipamentoId,
      sessaoId = null,
      status = "ok",
      numeroSerieInformado = "",
      localEncontrado = "",
      observacao = "",
      tipoEquipamento = "",
    },
    usuarioId,
    regionalId
  ) {
    const sb = obterClienteSupabase();
    const regId = Number(regionalId);
    const agora = new Date().toISOString();

    // Se a conferência foi feita fora da aba Conferência (ex.: Ler / Verificar),
    // vincula automaticamente à sessão aberta compatível (local + tipo) da regional.
    let sessaoAlvoId = sessaoId ? Number(sessaoId) : null;
    if (!sessaoAlvoId && regId) {
      let respAbertas = await sb
        .from("sessoes_conferencia")
        .select("id, local_filtro, tipo_filtro")
        .eq("regional_id", regId)
        .eq("status", "aberta")
        .order("criado_em", { ascending: false })
        .limit(10);

      if (respAbertas.error && String(respAbertas.error.message || "").toLowerCase().includes("tipo_filtro")) {
        respAbertas = await sb
          .from("sessoes_conferencia")
          .select("id, local_filtro")
          .eq("regional_id", regId)
          .eq("status", "aberta")
          .order("criado_em", { ascending: false })
          .limit(10);
      }

      const sessoesAbertas = respAbertas.data;
      if (Array.isArray(sessoesAbertas) && sessoesAbertas.length > 0) {
        let tipoAtual = String(tipoEquipamento || "").trim();
        const precisaChecarTipo = sessoesAbertas.some((s) => normalizarFiltroTipo(s.tipo_filtro) !== "");
        if (precisaChecarTipo && !tipoAtual) {
          const { data: eqTipo } = await sb
            .from("equipamentos")
            .select("tipo")
            .eq("id", Number(equipamentoId))
            .maybeSingle();
          tipoAtual = String((eqTipo && eqTipo.tipo) || "").trim();
        }

        const localAtual = String(localEncontrado || "").trim().toLowerCase();
        const compativel =
          sessoesAbertas.find((s) => {
            const filtroLocal = normalizarFiltroLocal(s.local_filtro).toLowerCase();
            const filtroTipo = normalizarFiltroTipo(s.tipo_filtro);
            const bateLocal = !filtroLocal || (localAtual && localAtual.includes(filtroLocal));
            const bateTipo = equipamentoCombinaTipo(tipoAtual, filtroTipo);
            return bateLocal && bateTipo;
          }) || null;
        if (compativel) {
          sessaoAlvoId = Number(compativel.id);
        }
      }
    }

    const { error: erroItem } = await sb.from("itens_conferencia").insert({
      regional_id: regId,
      sessao_id: sessaoAlvoId,
      equipamento_id: Number(equipamentoId),
      status,
      numero_serie_informado: String(numeroSerieInformado || "").trim(),
      local_encontrado: String(localEncontrado || "").trim(),
      observacao: String(observacao || "").trim(),
      usuario_id: usuarioId,
      conferido_em: agora,
    });
    if (erroItem) throw new Error(traduzirErroSupabase(erroItem));

    const { error: erroEq } = await sb
      .from("equipamentos")
      .update({
        ultima_conferencia_em: agora,
        ultima_conferencia_status: status,
        ultima_conferencia_por_id: usuarioId,
      })
      .eq("id", Number(equipamentoId));
    if (erroEq) throw new Error(traduzirErroSupabase(erroEq));
  }

  async alterarStatusSessao(sessaoId, novoStatus) {
    const sb = obterClienteSupabase();
    const concluidaEm = novoStatus === "concluida" ? new Date().toISOString() : null;
    const { error } = await sb
      .from("sessoes_conferencia")
      .update({ status: novoStatus, concluida_em: concluidaEm })
      .eq("id", sessaoId);
    if (error) throw new Error(traduzirErroSupabase(error));
  }

  async excluirSessao(sessaoId) {
    const sb = obterClienteSupabase();

    // Captura quais equipamentos foram conferidos nesta sessão para recalcular o selo após a exclusão
    let idsAfetados = [];
    try {
      const { data: itens } = await sb
        .from("itens_conferencia")
        .select("equipamento_id")
        .eq("sessao_id", sessaoId);
      idsAfetados = Array.from(new Set((itens || []).map((i) => Number(i.equipamento_id)).filter(Boolean)));
    } catch {}

    const { error } = await sb.from("sessoes_conferencia").delete().eq("id", sessaoId);
    if (error) throw new Error(traduzirErroSupabase(error));

    if (idsAfetados.length > 0) {
      await this._recalcularUltimaConferenciaEquipamentos(idsAfetados);
    }
  }

  async _recalcularUltimaConferenciaEquipamentos(equipamentoIds) {
    const sb = obterClienteSupabase();
    const ids = Array.from(new Set((equipamentoIds || []).map(Number).filter(Boolean)));
    if (ids.length === 0) return;

    const LOTE = 150;
    for (let i = 0; i < ids.length; i += LOTE) {
      const fatia = ids.slice(i, i + LOTE);
      const { data: restantes } = await sb
        .from("itens_conferencia")
        .select("equipamento_id, status, conferido_em, usuario_id")
        .in("equipamento_id", fatia)
        .order("conferido_em", { ascending: false })
        .order("id", { ascending: false });

      const maisRecente = new Map();
      for (const r of restantes || []) {
        const eqId = Number(r.equipamento_id);
        if (!maisRecente.has(eqId)) maisRecente.set(eqId, r);
      }

      const idsParaZerar = fatia.filter((id) => !maisRecente.has(id));
      if (idsParaZerar.length > 0) {
        await sb
          .from("equipamentos")
          .update({
            ultima_conferencia_status: null,
            ultima_conferencia_em: null,
            ultima_conferencia_por_id: null,
          })
          .in("id", idsParaZerar);
      }

      for (const [eqId, ultimo] of maisRecente.entries()) {
        await sb
          .from("equipamentos")
          .update({
            ultima_conferencia_status: ultimo.status,
            ultima_conferencia_em: ultimo.conferido_em,
            ultima_conferencia_por_id: ultimo.usuario_id,
          })
          .eq("id", eqId);
      }
    }
  }

  async zerarStatusConferenciaPorEscopo({ regionalId, localFiltro = "", tipoFiltro = "" }) {
    const sb = obterClienteSupabase();
    const filtroLocal = normalizarFiltroLocal(localFiltro);
    const tiposSql = expandirTiposSql(tipoFiltro);

    let consulta = sb
      .from("equipamentos")
      .update({
        ultima_conferencia_status: null,
        ultima_conferencia_em: null,
        ultima_conferencia_por_id: null,
      })
      .eq("regional_id", Number(regionalId));

    if (filtroLocal) {
      consulta = consulta.ilike("localizacao", `%${filtroLocal}%`);
    }
    if (tiposSql && tiposSql.length > 0) {
      consulta = consulta.in("tipo", tiposSql);
    }

    const { error } = await consulta;
    if (error) throw new Error(traduzirErroSupabase(error));
  }

  async zerarConferenciasRegional(regionalId, excluirSessoes = true) {
    const sb = obterClienteSupabase();
    const regId = Number(regionalId);

    const { error: erroEq } = await sb
      .from("equipamentos")
      .update({
        ultima_conferencia_status: null,
        ultima_conferencia_em: null,
        ultima_conferencia_por_id: null,
      })
      .eq("regional_id", regId);
    if (erroEq) throw new Error(traduzirErroSupabase(erroEq));

    if (excluirSessoes) {
      const { error: erroSess } = await sb.from("sessoes_conferencia").delete().eq("regional_id", regId);
      if (erroSess) throw new Error(traduzirErroSupabase(erroSess));
      // Também limpa eventuais conferências avulsas (sem sessão) se a política de DELETE estiver ativa
      try {
        await sb.from("itens_conferencia").delete().eq("regional_id", regId);
      } catch {}
    }
  }
}
