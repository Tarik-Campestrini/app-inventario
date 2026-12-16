const CHAVE_REGIONAL_STORAGE = "patrimonioti_regional_ativa_id";
const CHAVE_ABA_STORAGE = "patrimonioti_aba_atual";
const CHAVE_SESSAO_CONF_STORAGE = "patrimonioti_sessao_conf_id";
const ABAS_VALIDAS = new Set(["verificacao", "equipamentos", "conferencia", "movimentacoes", "admin", "conta"]);

/**
 * Centraliza o estado compartilhado da interface em memória, incluindo a Regional ativa (Multi-Tenant).
 */
export class GerenciadorEstado {
  constructor() {
    this.usuarioAtual = null;
    this.regionalAtiva = null;
    this.regionaisDisponiveis = [];
    this.abaAtual = "verificacao";
    this.localizacoes = [];
    this.tipos = [];
    this.equipamentos = [];
    this.sessaoConferenciaAtivaId = null;
    this.detalheConferenciaAtiva = null;
    this.subAbaConferencia = "pendentes";
  }

  definirUsuario(usuario) {
    this.usuarioAtual = usuario;
  }

  definirRegionais(lista) {
    this.regionaisDisponiveis = lista || [];
  }

  definirRegionalAtiva(regional) {
    const anteriorId = this.regionalAtiva ? this.regionalAtiva.id : null;
    const novaId = regional ? regional.id : null;
    const trocouRegional = anteriorId !== null && novaId !== null && Number(anteriorId) !== Number(novaId);

    this.regionalAtiva = regional || null;
    if (regional && regional.id) {
      try {
        localStorage.setItem(CHAVE_REGIONAL_STORAGE, String(regional.id));
      } catch {}
    }
    // Limpa caches específicos da regional anterior
    this.equipamentos = [];
    this.localizacoes = [];
    this.tipos = [];
    this.sessaoConferenciaAtivaId = null;
    this.detalheConferenciaAtiva = null;
    if (trocouRegional) {
      try {
        localStorage.removeItem(CHAVE_SESSAO_CONF_STORAGE);
      } catch {}
    }
  }

  salvarNavegacao(aba, sessaoConfId = undefined) {
    if (aba && ABAS_VALIDAS.has(aba)) {
      try {
        localStorage.setItem(CHAVE_ABA_STORAGE, aba);
      } catch {}
    }
    if (sessaoConfId !== undefined) {
      try {
        if (sessaoConfId) {
          localStorage.setItem(CHAVE_SESSAO_CONF_STORAGE, String(sessaoConfId));
        } else {
          localStorage.removeItem(CHAVE_SESSAO_CONF_STORAGE);
        }
      } catch {}
    }
  }

  obterAbaSalva() {
    try {
      const val = localStorage.getItem(CHAVE_ABA_STORAGE);
      return val && ABAS_VALIDAS.has(val) ? val : "verificacao";
    } catch {
      return "verificacao";
    }
  }

  obterSessaoConferenciaSalvaId() {
    try {
      const val = localStorage.getItem(CHAVE_SESSAO_CONF_STORAGE);
      const num = val ? Number(val) : null;
      return num && Number.isFinite(num) ? num : null;
    } catch {
      return null;
    }
  }

  obterRegionalSalvaId() {
    try {
      const val = localStorage.getItem(CHAVE_REGIONAL_STORAGE);
      return val ? Number(val) : null;
    } catch {
      return null;
    }
  }

  obterRegionalAtivaId() {
    if (this.regionalAtiva && this.regionalAtiva.id) return this.regionalAtiva.id;
    if (this.usuarioAtual && this.usuarioAtual.regionalId) return this.usuarioAtual.regionalId;
    return null;
  }

  ehSuperAdmin() {
    return Boolean(this.usuarioAtual && this.usuarioAtual.ehSuperAdmin);
  }

  ehAdministrador() {
    return Boolean(this.usuarioAtual && this.usuarioAtual.ehAdmin);
  }

  limparSessao() {
    this.usuarioAtual = null;
    this.regionalAtiva = null;
    this.regionaisDisponiveis = [];
    this.equipamentos = [];
    this.sessaoConferenciaAtivaId = null;
    this.detalheConferenciaAtiva = null;
    try {
      localStorage.removeItem(CHAVE_ABA_STORAGE);
      localStorage.removeItem(CHAVE_SESSAO_CONF_STORAGE);
    } catch {}
  }
}
