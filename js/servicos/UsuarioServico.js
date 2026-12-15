import { criarClienteAuxiliarCadastro, obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Usuario } from "../modelos/Usuario.js";

export class UsuarioServico {
  async listarUsuarios() {
    const sb = obterClienteSupabase();
    const { data, error } = await sb
      .from("usuarios")
      .select("*")
      .order("criado_em", { ascending: true });
    if (error) throw new Error(traduzirErroSupabase(error));
    return (data || []).map((r) => Usuario.deRegistro(r));
  }

  async criarUsuario({ nomeCompleto, email, senha, perfil }) {
    const clienteAuxiliar = criarClienteAuxiliarCadastro();
    const { data, error } = await clienteAuxiliar.auth.signUp({
      email: String(email || "").trim().toLowerCase(),
      password: String(senha || ""),
      options: {
        data: {
          nome_completo: String(nomeCompleto || "").trim(),
        },
      },
    });
    if (error) throw new Error(traduzirErroSupabase(error));
    if (!data || !data.user) {
      throw new Error("Não foi possível criar o usuário.");
    }
    // Por segurança, todo novo signUp nasce inativo e operador no trigger do banco.
    // O Administrador logado (validado via RLS) ativa e define o perfil escolhido logo em seguida.
    return this.atualizarUsuario(data.user.id, {
      nomeCompleto,
      perfil,
      ativo: true,
    });
  }

  async atualizarUsuario(id, { nomeCompleto, perfil, ativo }) {
    const sb = obterClienteSupabase();
    const { data, error } = await sb
      .from("usuarios")
      .update({
        nome_completo: String(nomeCompleto || "").trim(),
        perfil: perfil === "admin" ? "admin" : "operador",
        ativo: Boolean(ativo),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(traduzirErroSupabase(error));
    return Usuario.deRegistro(data);
  }
}
