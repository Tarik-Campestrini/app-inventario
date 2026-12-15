import { criarClienteAuxiliarCadastro, obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Usuario } from "../modelos/Usuario.js";

const SELECT_USUARIO = `
  *,
  regional:regionais(id, nome, codigo, entidade_glpi)
`;

export class UsuarioServico {
  async listarUsuarios(regionalFiltroId = null) {
    const sb = obterClienteSupabase();
    let consulta = sb.from("usuarios").select(SELECT_USUARIO).order("criado_em", { ascending: true });
    if (regionalFiltroId) {
      consulta = consulta.eq("regional_id", Number(regionalFiltroId));
    }
    const { data, error } = await consulta;
    if (error) throw new Error(traduzirErroSupabase(error));
    return (data || []).map((r) => Usuario.deRegistro(r));
  }

  async criarUsuario({ nomeCompleto, email, senha, perfil, regionalId }) {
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
    return this.atualizarUsuario(data.user.id, {
      nomeCompleto,
      perfil,
      regionalId,
      ativo: true,
    });
  }

  async atualizarUsuario(id, { nomeCompleto, perfil, regionalId, ativo }) {
    const sb = obterClienteSupabase();
    const perfilSeguro = ["super_admin", "admin", "operador"].includes(perfil) ? perfil : "operador";
    const campos = {
      nome_completo: String(nomeCompleto || "").trim(),
      perfil: perfilSeguro,
      ativo: Boolean(ativo),
    };
    if (regionalId !== undefined && regionalId !== null && regionalId !== "") {
      campos.regional_id = Number(regionalId);
    }

    const { data, error } = await sb
      .from("usuarios")
      .update(campos)
      .eq("id", id)
      .select(SELECT_USUARIO)
      .single();
    if (error) throw new Error(traduzirErroSupabase(error));
    return Usuario.deRegistro(data);
  }
}
