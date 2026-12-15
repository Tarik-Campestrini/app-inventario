import { obterConfiguracaoSupabase } from "./configuracao.js";

let clientePrincipal = null;
let assinaturaAtual = "";

function obterBibliotecaSupabase() {
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error("Biblioteca local do Supabase não carregou (vendor/supabase.min.js).");
  }
  return window.supabase;
}

export function obterClienteSupabase() {
  const cfg = obterConfiguracaoSupabase();
  if (!cfg) {
    throw new Error("Supabase ainda não configurado.");
  }
  const assinatura = `${cfg.url}|${cfg.chaveAnon}`;
  if (clientePrincipal && assinaturaAtual === assinatura) {
    return clientePrincipal;
  }
  const lib = obterBibliotecaSupabase();
  clientePrincipal = lib.createClient(cfg.url, cfg.chaveAnon, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  assinaturaAtual = assinatura;
  return clientePrincipal;
}

/**
 * Cliente isolado sem persistência de sessão — usado pelo Administrador para
 * cadastrar novos usuários sem substituir a própria sessão logada.
 */
export function criarClienteAuxiliarCadastro() {
  const cfg = obterConfiguracaoSupabase();
  if (!cfg) {
    throw new Error("Supabase ainda não configurado.");
  }
  const lib = obterBibliotecaSupabase();
  return lib.createClient(cfg.url, cfg.chaveAnon, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "patrimonioti_auxiliar_cadastro",
    },
  });
}

export function reiniciarClienteSupabase() {
  clientePrincipal = null;
  assinaturaAtual = "";
}

/**
 * Busca automaticamente todas as páginas de uma consulta Supabase (de 1.000 em 1.000),
 * evitando o corte padrão de 1.000 linhas em exportações, conferências e importações.
 */
export async function buscarTodasPaginas(criarConsulta, tamanhoLote = 1000) {
  const todos = [];
  let inicio = 0;
  while (true) {
    const { data, error } = await criarConsulta().range(inicio, inicio + tamanhoLote - 1);
    if (error) throw error;
    const lote = data || [];
    todos.push(...lote);
    if (lote.length < tamanhoLote) break;
    inicio += tamanhoLote;
  }
  return todos;
}
