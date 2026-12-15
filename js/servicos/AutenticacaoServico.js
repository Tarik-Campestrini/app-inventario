import { obterClienteSupabase } from "../nucleo/cliente_supabase.js";
import { traduzirErroSupabase } from "../nucleo/utilitarios.js";
import { Usuario } from "../modelos/Usuario.js";

export class AutenticacaoServico {
  async verificarExisteUsuarioCadastrado() {
    const sb = obterClienteSupabase();
    const { data, error } = await sb.rpc("existe_usuario_cadastrado");
    if (error) {
      throw new Error(traduzirErroSupabase(error));
    }
    return Boolean(data);
  }

  async obterUsuarioLogado() {
    const sb = obterClienteSupabase();
    const {
      data: { session },
      error: erroSessao,
    } = await sb.auth.getSession();
    if (erroSessao) throw new Error(traduzirErroSupabase(erroSessao));
    if (!session || !session.user) return null;

    const { data, error } = await sb
      .from("usuarios")
      .select("*")
      .eq("id", session.user.id)
      .maybeSingle();

    if (error) throw new Error(traduzirErroSupabase(error));
    if (!data) {
      await sb.auth.signOut();
      return null;
    }
    const usuario = Usuario.deRegistro(data);
    if (!usuario.ativo) {
      await sb.auth.signOut();
      throw new Error("Seu usuário está desativado. Contate o administrador.");
    }
    return usuario;
  }

  async entrar(email, senha) {
    const sb = obterClienteSupabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email: String(email || "").trim().toLowerCase(),
      password: String(senha || ""),
    });
    if (error) throw new Error(traduzirErroSupabase(error));
    if (!data.user) throw new Error("Não foi possível autenticar.");
    return this.obterUsuarioLogado();
  }

  async cadastrarPrimeiroAdmin(nomeCompleto, email, senha) {
    const jaExiste = await this.verificarExisteUsuarioCadastrado();
    if (jaExiste) {
      throw new Error("Já existe um administrador cadastrado. Peça acesso ao administrador ou faça login.");
    }
    const sb = obterClienteSupabase();
    const { data, error } = await sb.auth.signUp({
      email: String(email || "").trim().toLowerCase(),
      password: String(senha || ""),
      options: {
        data: {
          nome_completo: String(nomeCompleto || "").trim(),
          perfil: "admin",
        },
      },
    });
    if (error) throw new Error(traduzirErroSupabase(error));
    if (!data.session) {
      throw new Error(
        "Conta criada! Se o Supabase exigir confirmação de e-mail, confirme na caixa de entrada ou desative 'Confirm email' no painel do Supabase."
      );
    }
    return this.obterUsuarioLogado();
  }

  async alterarMinhaSenha(novaSenha) {
    const sb = obterClienteSupabase();
    const { error } = await sb.auth.updateUser({ password: String(novaSenha || "") });
    if (error) throw new Error(traduzirErroSupabase(error));
  }

  async sair() {
    const sb = obterClienteSupabase();
    await sb.auth.signOut();
  }
}
