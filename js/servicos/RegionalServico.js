import { obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Regional } from "../modelos/Regional.js";

export class RegionalServico {
  /**
   * Lista regionais ativas para a tela de login (funciona antes de autenticar via RPC segura).
   */
  async listarRegionaisAtivasLogin() {
    const sb = obterClienteSupabase();
    const { data, error } = await sb.rpc("listar_regionais_ativas");
    if (error) throw new Error(traduzirErroSupabase(error));
    return (data || []).map((r) => Regional.deRegistro(r));
  }

  async listarRegionaisAcessiveis() {
    const sb = obterClienteSupabase();
    const { data, error } = await sb
      .from("regionais")
      .select("*")
      .order("nome", { ascending: true });
    if (error) throw new Error(traduzirErroSupabase(error));
    return (data || []).map((r) => Regional.deRegistro(r));
  }

  async obterResumoAdminRegionais() {
    const sb = obterClienteSupabase();
    const { data, error } = await sb.rpc("obter_resumo_admin_regionais");
    if (error) throw new Error(traduzirErroSupabase(error));
    return (data || []).map((r) => Regional.deRegistro(r));
  }

  async criarRegional({ nome, codigo, entidadeGlpi }) {
    const sb = obterClienteSupabase();
    const nomeLimpo = String(nome || "").trim();
    const codigoLimpo = String(codigo || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "");
    if (!nomeLimpo) throw new Error("Informe o nome da regional.");
    if (!codigoLimpo) throw new Error("Informe um código curto para a regional (ex.: BAURU).");

    const { data, error } = await sb
      .from("regionais")
      .insert({
        nome: nomeLimpo,
        codigo: codigoLimpo,
        entidade_glpi: String(entidadeGlpi || "").trim(),
        ativa: true,
      })
      .select()
      .single();
    if (error) throw new Error(traduzirErroSupabase(error));
    return Regional.deRegistro(data);
  }

  async atualizarRegional(id, { nome, codigo, entidadeGlpi, ativa }) {
    const sb = obterClienteSupabase();
    const codigoLimpo = String(codigo || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "");
    const { data, error } = await sb
      .from("regionais")
      .update({
        nome: String(nome || "").trim(),
        codigo: codigoLimpo,
        entidade_glpi: String(entidadeGlpi || "").trim(),
        ativa: Boolean(ativa),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(traduzirErroSupabase(error));
    return Regional.deRegistro(data);
  }
}
