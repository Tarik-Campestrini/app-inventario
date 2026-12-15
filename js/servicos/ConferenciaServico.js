import { obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Equipamento } from "../modelos/Equipamento.js";
import { ItemConferencia } from "../modelos/ItemConferencia.js";
import { SessaoConferencia } from "../modelos/SessaoConferencia.js";

export class ConferenciaServico {
  async _obterEsperadosDaSessao(localFiltro) {
    const sb = obterClienteSupabase();
    let consulta = sb
      .from("equipamentos")
      .select("*")
      .neq("status", "Baixado")
      .order("patrimonio", { ascending: true });

    if (localFiltro && localFiltro.trim()) {
      consulta = consulta.ilike("localizacao", localFiltro.trim());
    }
    const { data, error } = await consulta;
    if (error) throw new Error(traduzirErroSupabase(error));
    return (data || []).map((r) => Equipamento.deRegistro(r));
  }

  _calcularTotais(sessao, esperados, itens) {
    const idsEsperados = new Set(esperados.map((e) => e.id));
    const maisRecentePorEq = new Map();
    for (const item of itens) {
      if (!maisRecentePorEq.has(item.equipamentoId)) {
        maisRecentePorEq.set(item.equipamentoId, item);
      }
    }
    const conferidosUnicos = Array.from(maisRecentePorEq.values());
    const conferidosEsperados = conferidosUnicos.filter((i) => idsEsperados.has(i.equipamentoId));
    sessao.totalEsperado = idsEsperados.size;
    sessao.totalConferido = conferidosUnicos.length;
    sessao.totalOk = conferidosUnicos.filter((i) => i.status === "ok").length;
    sessao.totalDivergente = conferidosUnicos.filter((i) => i.status === "divergente").length;
    sessao.totalPendente = Math.max(idsEsperados.size - conferidosEsperados.length, 0);
    return { maisRecentePorEq, conferidosUnicos };
  }

  async listarSessoes() {
    const sb = obterClienteSupabase();
    const [respSessoes, respItens, respEq] = await Promise.all([
      sb
        .from("sessoes_conferencia")
        .select("*, criador:usuarios(nome_completo)")
        .order("criado_em", { ascending: false }),
      sb
        .from("itens_conferencia")
        .select("id, sessao_id, equipamento_id, status, conferido_em")
        .not("sessao_id", "is", null)
        .order("conferido_em", { ascending: false }),
      sb.from("equipamentos").select("id, localizacao, status").neq("status", "Baixado"),
    ]);

    if (respSessoes.error) throw new Error(traduzirErroSupabase(respSessoes.error));
    if (respItens.error) throw new Error(traduzirErroSupabase(respItens.error));
    if (respEq.error) throw new Error(traduzirErroSupabase(respEq.error));

    const todosAtivos = (respEq.data || []).map((e) => Equipamento.deRegistro(e));
    const todosItens = (respItens.data || []).map((i) => ItemConferencia.deRegistro(i));

    return (respSessoes.data || []).map((row) => {
      const sessao = SessaoConferencia.deRegistro(row);
      const esperados = sessao.localFiltro
        ? todosAtivos.filter((e) => e.localizacao.toLowerCase() === sessao.localFiltro.toLowerCase())
        : todosAtivos;
      const itensDaSessao = todosItens.filter((i) => i.sessaoId === sessao.id);
      this._calcularTotais(sessao, esperados, itensDaSessao);
      return sessao;
    });
  }

  async criarSessao({ nome, localFiltro, observacoes }, usuarioId) {
    const sb = obterClienteSupabase();
    const { data, error } = await sb
      .from("sessoes_conferencia")
      .insert({
        nome: String(nome || "").trim(),
        local_filtro: String(localFiltro || "").trim(),
        observacoes: String(observacoes || "").trim(),
        status: "aberta",
        criado_por_id: usuarioId,
      })
      .select("*, criador:usuarios(nome_completo)")
      .single();
    if (error) throw new Error(traduzirErroSupabase(error));
    return SessaoConferencia.deRegistro(data);
  }

  async obterDetalheSessao(sessaoId) {
    const sb = obterClienteSupabase();
    const [respSessao, respItens] = await Promise.all([
      sb
        .from("sessoes_conferencia")
        .select("*, criador:usuarios(nome_completo)")
        .eq("id", sessaoId)
        .single(),
      sb
        .from("itens_conferencia")
        .select(`
          *,
          equipamento:equipamentos(patrimonio, numero_serie, tipo, marca, modelo, localizacao),
          usuario:usuarios(nome_completo)
        `)
        .eq("sessao_id", sessaoId)
        .order("conferido_em", { ascending: false }),
    ]);

    if (respSessao.error) throw new Error(traduzirErroSupabase(respSessao.error));
    if (respItens.error) throw new Error(traduzirErroSupabase(respItens.error));

    const sessao = SessaoConferencia.deRegistro(respSessao.data);
    const esperados = await this._obterEsperadosDaSessao(sessao.localFiltro);
    const itens = (respItens.data || []).map((i) => ItemConferencia.deRegistro(i));
    const { maisRecentePorEq, conferidosUnicos } = this._calcularTotais(sessao, esperados, itens);

    const pendentes = esperados.filter((e) => !maisRecentePorEq.has(e.id));
    const divergentes = conferidosUnicos.filter((i) => i.status === "divergente");

    return {
      sessao,
      esperados,
      pendentes,
      conferidos: conferidosUnicos,
      divergentes,
    };
  }

  async registrarConferencia(
    { equipamentoId, sessaoId = null, status = "ok", numeroSerieInformado = "", localEncontrado = "", observacao = "" },
    usuarioId
  ) {
    const sb = obterClienteSupabase();
    const agora = new Date().toISOString();

    const { error: erroItem } = await sb.from("itens_conferencia").insert({
      sessao_id: sessaoId || null,
      equipamento_id: equipamentoId,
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
      .eq("id", equipamentoId);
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
}
