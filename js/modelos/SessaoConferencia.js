export const TIPOS_COMPUTADORES = ["Desktop", "Notebook", "Mini PC", "All-in-One", "Computador"];
const TIPOS_COMPUTADORES_MIN = new Set(TIPOS_COMPUTADORES.map((t) => t.toLowerCase()));

export function ehTipoComputador(tipo) {
  return TIPOS_COMPUTADORES_MIN.has(String(tipo || "").trim().toLowerCase());
}

export function parsearFiltrosTipo(tipoFiltro) {
  const bruto = Array.isArray(tipoFiltro)
    ? tipoFiltro
    : String(tipoFiltro || "").split(",");

  const vistos = new Set();
  const itens = [];
  for (const parte of bruto) {
    const limpo = String(parte || "").trim();
    const min = limpo.toLowerCase();
    if (!limpo || min === "todos" || min === "todos os equipamentos") continue;
    if (vistos.has(min)) continue;
    vistos.add(min);
    itens.push(limpo);
  }

  const temComputadores = itens.includes("__COMPUTADORES__");
  if (!temComputadores) return itens;
  // Evita redundância se o usuário tiver __COMPUTADORES__ e também Desktop/Notebook
  return itens.filter((v) => v === "__COMPUTADORES__" || !ehTipoComputador(v));
}

export function serializarFiltrosTipo(tipoFiltro) {
  return parsearFiltrosTipo(tipoFiltro).join(",");
}

export function expandirTiposSql(tipoFiltro) {
  const lista = parsearFiltrosTipo(tipoFiltro);
  if (lista.length === 0) return null;
  const expandidos = new Set();
  for (const item of lista) {
    if (item === "__COMPUTADORES__") {
      TIPOS_COMPUTADORES.forEach((t) => expandidos.add(t));
    } else {
      expandidos.add(item);
    }
  }
  return Array.from(expandidos);
}

export function equipamentoCombinaTipo(tipoEquipamento, tipoFiltro) {
  const lista = parsearFiltrosTipo(tipoFiltro);
  if (lista.length === 0) return true;
  const tipo = String(tipoEquipamento || "").trim().toLowerCase();
  return lista.some((filtro) => {
    if (filtro === "__COMPUTADORES__") {
      return TIPOS_COMPUTADORES_MIN.has(tipo);
    }
    return tipo === filtro.toLowerCase();
  });
}

export function formatarRotuloTipoFiltro(tipoFiltro) {
  const lista = parsearFiltrosTipo(tipoFiltro);
  if (lista.length === 0) return "Todos os equipamentos";
  return lista.map((f) => (f === "__COMPUTADORES__" ? "Computadores" : f)).join(" + ");
}

export class SessaoConferencia {
  constructor(dados = {}) {
    this.id = dados.id ?? null;
    this.nome = dados.nome ?? "";
    this.localFiltro = dados.local_filtro ?? dados.localFiltro ?? "";
    this.tipoFiltro = dados.tipo_filtro ?? dados.tipoFiltro ?? "";
    this.status = dados.status ?? "aberta"; // 'aberta' | 'concluida'
    this.observacoes = dados.observacoes ?? "";
    this.criadoPorId = dados.criado_por_id ?? dados.criadoPorId ?? null;
    this.criadoPorNome = (dados.criador && dados.criador.nome_completo) || dados.criadoPorNome || "";
    this.criadoEm = dados.criado_em ?? dados.criadoEm ?? null;
    this.concluidaEm = dados.concluida_em ?? dados.concluidaEm ?? null;

    this.totalEsperado = Number(dados.totalEsperado ?? 0);
    this.totalConferido = Number(dados.totalConferido ?? 0);
    this.totalOk = Number(dados.totalOk ?? 0);
    this.totalDivergente = Number(dados.totalDivergente ?? 0);
    this.totalPendente = Number(dados.totalPendente ?? 0);
  }

  get rotuloTipoFiltro() {
    return formatarRotuloTipoFiltro(this.tipoFiltro);
  }

  get percentualExato() {
    if (this.totalEsperado <= 0) {
      return this.totalConferido > 0 ? 100 : 0;
    }
    const concluidos = Math.max(this.totalEsperado - this.totalPendente, 0);
    return Math.min(100, (concluidos / this.totalEsperado) * 100);
  }

  get percentualConcluido() {
    return Number(this.percentualExato.toFixed(1));
  }

  get percentualLarguraBarra() {
    const p = this.percentualExato;
    if (p <= 0) return 0;
    return Math.max(p, 2);
  }

  get percentualFormatado() {
    const p = this.percentualExato;
    if (p <= 0) return "0%";
    if (p >= 100) return "100%";
    if (p < 10) return `${p.toFixed(1).replace(".", ",")}%`;
    return `${Math.round(p)}%`;
  }

  get estaAberta() {
    return this.status === "aberta";
  }

  static deRegistro(registro) {
    return registro ? new SessaoConferencia(registro) : null;
  }
}
