const CHAVE_REGIONAL_STORAGE = "patrimonioti_regional_ativa_id";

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
  }
}
