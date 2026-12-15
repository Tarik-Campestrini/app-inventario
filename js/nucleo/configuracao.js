/**
 * Configuração pública de conexão com o Supabase.
 * A URL e a Chave Pública (anon key) são seguras para o frontend quando as
 * políticas de segurança RLS (banco/esquema_supabase.sql) estão ativadas.
 */
export const CONFIGURACAO_SUPABASE = {
  url: "https://syebpgnjbtetzyzpaiqe.supabase.co",
  chaveAnon: "sb_publishable_LYcljZmHedfU8NtbkN9GuA_FajS4efF",
};

const CHAVE_STORAGE = "patrimonioti_supabase_config";

export function obterConfiguracaoSupabase() {
  if (CONFIGURACAO_SUPABASE.url && CONFIGURACAO_SUPABASE.chaveAnon) {
    return {
      url: CONFIGURACAO_SUPABASE.url.trim().replace(/\/+$/, ""),
      chaveAnon: CONFIGURACAO_SUPABASE.chaveAnon.trim(),
      origem: "codigo",
    };
  }
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_STORAGE) || "null");
    if (salvo && salvo.url && salvo.chaveAnon) {
      return {
        url: String(salvo.url).trim().replace(/\/+$/, ""),
        chaveAnon: String(salvo.chaveAnon).trim(),
        origem: "navegador",
      };
    }
  } catch {
    // Ignora JSON inválido salvo localmente
  }
  return null;
}

export function salvarConfiguracaoLocal(url, chaveAnon) {
  const limpo = {
    url: String(url || "").trim().replace(/\/+$/, ""),
    chaveAnon: String(chaveAnon || "").trim(),
  };
  if (!limpo.url.startsWith("https://")) {
    throw new Error("A URL do Supabase deve começar com https://");
  }
  if (limpo.chaveAnon.length < 20) {
    throw new Error("Informe a Chave Pública (anon key) válida do Supabase.");
  }
  localStorage.setItem(CHAVE_STORAGE, JSON.stringify(limpo));
  return limpo;
}

export function limparConfiguracaoLocal() {
  localStorage.removeItem(CHAVE_STORAGE);
}
