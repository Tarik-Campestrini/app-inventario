import { formatarDataHora } from "../nucleo/utilitarios.js";
import { Equipamento } from "../modelos/Equipamento.js";
import { equipamentoCombinaTipo, formatarRotuloTipoFiltro } from "../modelos/SessaoConferencia.js";

const APELIDOS_COLUNAS = {
  // Nome / Hostname (GLPI)
  nome: "nome",
  hostname: "nome",
  nome_computador: "nome",
  nome_equipamento: "nome",
  maquina: "nome",
  computer: "nome",

  // Entidade (GLPI)
  entidade: "entidade",
  entity: "entidade",
  orgao: "entidade",
  secretaria: "entidade",

  // Rede / Conectividade - IP (GLPI)
  rede: "rede",
  network: "rede",
  conectividade_ip: "conectividadeIp",
  conectividade: "conectividadeIp",
  ip: "conectividadeIp",
  ips: "conectividadeIp",
  endereco_ip: "conectividadeIp",
  enderecos_ip: "conectividadeIp",

  // Patrimônio / Número de inventário (GLPI)
  numero_de_inventario: "patrimonio",
  numero_inventario: "patrimonio",
  n_inventario: "patrimonio",
  num_inventario: "patrimonio",
  inventario: "patrimonio",
  otherserial: "patrimonio",
  patrimonio: "patrimonio",
  n_patrimonio: "patrimonio",
  num_patrimonio: "patrimonio",
  numero_patrimonio: "patrimonio",
  numero_de_patrimonio: "patrimonio",
  cod_patrimonio: "patrimonio",
  codigo_patrimonio: "patrimonio",
  codigo: "patrimonio",
  codigo_de_barras: "patrimonio",
  cod_barras: "patrimonio",
  barcode: "patrimonio",
  plaqueta: "patrimonio",
  n_plaqueta: "patrimonio",
  tombo: "patrimonio",
  tombamento: "patrimonio",
  etiqueta: "patrimonio",
  tag: "patrimonio",
  asset: "patrimonio",
  asset_tag: "patrimonio",
  ativo: "patrimonio",
  id_ativo: "patrimonio",

  // Número complementar do patrimônio (quando dividido em Patrimonio="SDR" + Numero="5839")
  numero: "numeroPatrimonio",
  num: "numeroPatrimonio",
  nro: "numeroPatrimonio",
  no: "numeroPatrimonio",

  // Número de Série (GLPI)
  numero_de_serie: "numeroSerie",
  numero_serie: "numeroSerie",
  n_serie: "numeroSerie",
  no_serie: "numeroSerie",
  num_serie: "numeroSerie",
  serie: "numeroSerie",
  serial: "numeroSerie",
  serial_number: "numeroSerie",
  serial_no: "numeroSerie",
  sn: "numeroSerie",
  s_n: "numeroSerie",
  service_tag: "numeroSerie",
  servicetag: "numeroSerie",
  st: "numeroSerie",
  imei: "numeroSerie",

  // Tipo / Categoria (GLPI)
  tipo: "tipo",
  tipo_equipamento: "tipo",
  tipo_de_equipamento: "tipo",
  categoria: "tipo",
  classe: "tipo",
  grupo: "tipo",
  equipamento: "tipo",
  item: "tipo",
  especie: "tipo",

  // Marca / Fabricante (GLPI)
  marca: "marca",
  fabricante: "marca",
  brand: "marca",
  manufacturer: "marca",

  // Modelo / Descrição (GLPI)
  modelo: "modelo",
  model: "modelo",
  descricao: "modelo",
  descricao_equipamento: "modelo",
  descricao_do_equipamento: "modelo",
  descricao_do_bem: "modelo",
  desc: "modelo",
  especificacao: "modelo",
  configuracao: "modelo",

  // Localização / Setor (GLPI)
  localizacao: "localizacao",
  local: "localizacao",
  local_atual: "localizacao",
  local_fisico: "localizacao",
  setor: "localizacao",
  sala: "localizacao",
  departamento: "localizacao",
  depto: "localizacao",
  unidade: "localizacao",
  filial: "localizacao",
  andar: "localizacao",
  area: "localizacao",
  ambiente: "localizacao",
  centro_de_custo: "localizacao",
  centro_custo: "localizacao",
  cc: "localizacao",
  location: "localizacao",

  // Responsável / Usuário (GLPI)
  responsavel: "responsavel",
  usuario: "responsavel",
  usuario_atual: "responsavel",
  colaborador: "responsavel",
  funcionario: "responsavel",
  nome_usuario: "responsavel",
  utilizador: "responsavel",
  portador: "responsavel",
  dono: "responsavel",
  owner: "responsavel",
  alocado_para: "responsavel",

  // Status (GLPI)
  status: "status",
  situacao: "status",
  estado: "status",
  estado_conservacao: "status",
  condicao: "status",

  // Observações
  observacoes: "observacoes",
  observacao: "observacoes",
  obs: "observacoes",
  notas: "observacoes",
  comentarios: "observacoes",
  comentario: "observacoes",
  detalhes: "observacoes",
};

const COLUNAS_IGNORAR_EM_OBS = new Set(["ultima_atualizacao", "last_update", "data_modificacao"]);

const ABAS_IGNORADAS_AUTO = new Set([
  "contagem",
  "resumo",
  "totais",
  "total",
  "dashboard",
  "painel",
  "grafico",
  "graficos",
  "indice",
  "capa",
]);

const ABAS_GENERICAS_SEM_TIPO = new Set([
  "csv",
  "glpi",
  "equipamento",
  "equipamentos",
  "planilha1",
  "planilha2",
  "sheet1",
  "sheet2",
  "dados",
  "base",
  "inventario",
  "patrimonio",
  "ativos",
  "geral",
  "equipamentos_limpos",
]);

const PADROES_TIPOS = [
  [/\b(notebook|laptop|ultrabook|macbook|chromebook|thinkpad|latitude|inspiron|vostro|elitebook|probook|ideapad|vivobook|zenbook|q470c|500p4c)\b/i, "Notebook"],
  [/\b(mini\s*pc|m75q|tiny)\b/i, "Mini PC"],
  [/\b(desktop|computador|microcomputador|cpu|pc|workstation|optiplex|thinkcentre|elitedesk|prodesk|all[\s-]*in[\s-]*one|aio|imac|mac\s*mini)\b/i, "Desktop"],
  [/\b(50pug\d+|smart\s*tv|televisor|\btv\b)\b/i, "TV"],
  [/\b(monitor|tela|display|s22e|s24e|24mk)\b/i, "Monitor"],
  [/\b(webcam|c925e|c920|rally|conn+ect)\b/i, "WebCam"],
  [/\b(headset|fone|ahx[\s-]*3000|b05[\s-]*leather)\b/i, "Headset"],
  [/\b(videowall|video\s*wall|controller\s*player)\b/i, "VideoWall"],
  [/\b(projetor|eb725fi)\b/i, "Projetor"],
  [/\b(impressora|multifuncional|scanner|escaner|plotter|etiquetadora|termica|laserjet|ecotank)\b/i, "Impressora"],
  [/\b(nobreak|no[\s-]*break|ups|estabilizador)\b/i, "Nobreak"],
  [/\b(switch|catalyst|hub)\b/i, "Switch"],
  [/\b(access\s*point|msm430|\bap\b|unifi)\b/i, "Access Point"],
  [/\b(conversor|fiberethernet|acerlink)\b/i, "Conversor Midia"],
  [/\b(roteador|router|mikrotik|modem|firewall)\b/i, "Roteador"],
  [/\b(servidor|server|poweredge|proliant|storage|nas|rack)\b/i, "Servidor"],
  [/\b(celular|smartphone|iphone|tablet|ipad|coletor)\b/i, "Celular/Tablet"],
  [/\b(telefone|ramal|voip|teclado|mouse|dock|docking|leitor|camera|cftv)\b/i, "Periférico"],
];

const MARCAS_CONHECIDAS = [
  "Dell",
  "Lenovo",
  "HP",
  "Apple",
  "Acer",
  "Asus",
  "Samsung",
  "LG",
  "Philips",
  "AOC",
  "Epson",
  "Brother",
  "Canon",
  "Ricoh",
  "Kyocera",
  "Xerox",
  "Zebra",
  "Elgin",
  "Bematech",
  "Cisco",
  "Mikrotik",
  "Ubiquiti",
  "TP-Link",
  "D-Link",
  "Intelbras",
  "APC",
  "SMS",
  "NHS",
  "Ragtech",
  "Logitech",
  "Microsoft",
  "Positivo",
  "Multilaser",
  "Avell",
  "Vaio",
  "MSI",
  "Gigabyte",
  "Motorola",
  "Xiaomi",
  "BenQ",
  "ViewSonic",
  "Honeywell",
  "Datalogic",
  "Grandstream",
  "Yealink",
  "Poly",
  "Jabra",
  "Fortinet",
  "Sophos",
  "Aruba",
  "AGEM",
  "MIGTEC",
  "FiberEthernet",
];

const MARCAS_POR_MODELO = [
  [/\b(thinkcentre|thinkpad|ideapad|s22e|s24e)\b/i, "Lenovo"],
  [/\b(50pug\d+)\b/i, "Philips"],
  [/\b(sansung|samsung|q470c|500p4c)\b/i, "Samsung"],
  [/\b(latitude|optiplex|inspiron|vostro|poweredge)\b/i, "Dell"],
  [/\b(elitebook|probook|elitedesk|prodesk|msm430|proliant)\b/i, "HP"],
  [/\b(catalyst)\b/i, "Cisco"],
  [/\b(c925e|c920|rally)\b/i, "Logitech"],
  [/\b(eb725fi|ecotank)\b/i, "Epson"],
];

const SIGLAS_MAIUSCULAS = new Set([
  "TI",
  "GTI",
  "RH",
  "DP",
  "CPD",
  "ADM",
  "SAC",
  "CEO",
  "CFO",
  "CTO",
  "COO",
  "CFTV",
  "NOC",
  "SOC",
  "QA",
  "BI",
  "ERP",
  "CRM",
  "N1",
  "N2",
  "N3",
  "P2",
  "P3",
  "P&D",
  "II",
  "III",
  "IV",
  "SP",
  "RJ",
  "MG",
  "PR",
  "SC",
  "RS",
  "BA",
  "DF",
  "GO",
  "PE",
  "CE",
  "CATI",
  "CETESB",
  "DETRAN",
  "PGE",
  "SGRI",
  "CFB",
  "DRADS",
  "DCPD",
  "CRTE",
  "PAT",
  "CRTE/PAT",
  "STARTUP",
  "SDR",
  "SEP",
  "ERG",
]);

const PREPOSICOES_MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e", "em", "na", "no", "para", "com", "a", "o"]);

export function normalizarCabecalho(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function limparIps(valor) {
  if (valor === null || valor === undefined) return "";
  const itens = String(valor)
    .split(/[\r\n,;|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unicos = [...new Set(itens)];
  unicos.sort((a, b) => {
    const aV4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(a) ? 0 : 1;
    const bV4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(b) ? 0 : 1;
    return aV4 - bV4;
  });
  return unicos.join("\n");
}

function limparCelula(valor) {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) return "";
    return Number.isInteger(valor) ? String(valor) : String(valor);
  }
  return String(valor)
    .replace(/\u00a0/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function limparCodigo(valor) {
  let texto = limparCelula(valor);
  if (/^\d+\.0+$/.test(texto)) {
    texto = texto.replace(/\.0+$/, "");
  }
  return texto;
}

function ehValorVazioSemantico(texto) {
  const norm = normalizarCabecalho(texto);
  return (
    !norm ||
    [
      "sem_patrimonio",
      "sem_sn",
      "sem_s_n",
      "sem_serie",
      "sem_numero",
      "sem_usuarios",
      "sem_usuario",
      "nao_possui",
      "n_a",
      "na",
      "nenhum",
      "-",
    ].includes(norm)
  );
}

/**
 * Padroniza códigos de patrimônio preservando o padrão oficial do GLPI:
 * - "SDR 005631" -> "SDR 005631"
 * - "SDR 002077 SGRI 016669" -> "SDR 002077 SGRI 016669" (mantém ambas as etiquetas!)
 * - Prefixo + Número separados ("SDR" + "5839") -> "SDR 005839"
 */
export function padronizarPatrimonio(valorPatrimonio, valorNumero = "") {
  const p = limparCodigo(valorPatrimonio);
  const n = limparCodigo(valorNumero);

  const pVazio = ehValorVazioSemantico(p);
  const nVazio = ehValorVazioSemantico(n);

  if (pVazio && nVazio) return "";

  let combinado = "";
  if (!pVazio && !nVazio) {
    if (/^[A-Za-z]{2,8}$/.test(p) && /^\d{1,6}$/.test(n)) {
      return `${p.toUpperCase()} ${n.padStart(6, "0")}`;
    }
    combinado = `${p} ${n}`.trim();
  } else {
    combinado = pVazio ? n : p;
  }

  // Se for etiqueta única tipo "SDR005327" ou "SDR 5327" -> "SDR 005327" (compatível com GLPI)
  const m = combinado.match(/^([A-Za-z]{2,8})\s*[- ]?\s*(\d{1,6})$/);
  if (m) {
    return `${m[1].toUpperCase()} ${m[2].padStart(6, "0")}`;
  }
  return combinado;
}

function padronizarNomeProprio(texto) {
  const limpo = limparCelula(texto);
  if (!limpo) return "";
  // Mantém hierarquias do GLPI intactas (ex.: "Escritório Regional de Governo Registro > ERG Registro - ADMINISTRACAO")
  if (limpo.includes(">")) return limpo;

  const upperInteiro = limpo.toUpperCase();
  if (SIGLAS_MAIUSCULAS.has(upperInteiro)) return upperInteiro;

  const tudoMaiusculo = limpo === upperInteiro && /[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(limpo);
  const tudoMinusculo = limpo === limpo.toLowerCase() && /[a-záéíóúâêôãõç]/.test(limpo);
  if (!tudoMaiusculo && !tudoMinusculo) return limpo;

  return limpo
    .split(" ")
    .map((palavra, idx) => {
      const upper = palavra.toUpperCase();
      if (SIGLAS_MAIUSCULAS.has(upper)) return upper;
      const lower = palavra.toLowerCase();
      if (idx > 0 && PREPOSICOES_MINUSCULAS.has(lower)) return lower;
      if (/^[a-z0-9]{1,2}\d+$/i.test(palavra)) return upper;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Padroniza status diretamente para os valores oficiais do GLPI:
 * 'Em Uso' | 'Validar' | 'Estoque' | 'Defeito' | 'Baixado'
 */
function normalizarStatusGlpi(valor, localizacao = "") {
  const raw = normalizarCabecalho(valor);
  if (!raw) {
    if (normalizarCabecalho(localizacao) === "estoque") return "Estoque";
    return "Em Uso";
  }
  if (/valid|confer|pendent/.test(raw)) return "Validar";
  if (/baix|descart|sucat|inativ|doad|perdid|roub|furt|extrav|alien/.test(raw)) return "Baixado";
  if (/defeit|manut|quebr|consert|repar|assist|garant|avari|danif|problema/.test(raw)) return "Defeito";
  if (/estoq|dispon|reserv|parad|guard|almox|sem_uso|livre|novo/.test(raw)) return "Estoque";
  if (/em_uso|ativ|uso|func|operac|ok|aloc|prod|bom|otim/.test(raw)) return "Em Uso";
  return "Em Uso";
}

function statusParaGlpiExportacao(status) {
  if (status === "Ativo") return "Em Uso";
  if (status === "Em estoque") return "Estoque";
  if (status === "Em manutenção") return "Defeito";
  return status || "Em Uso";
}

function formatarDataGlpi(iso) {
  const data = iso ? new Date(iso) : new Date();
  if (Number.isNaN(data.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${p(data.getDate())}-${p(data.getMonth() + 1)}-${data.getFullYear()} ${p(data.getHours())}:${p(data.getMinutes())}`;
}

function inferirTipoEMarca(textoDescricao, tipoAtual, marcaAtual, tipoPadraoAba = "") {
  let tipo = limparCelula(tipoAtual);
  let marca = limparCelula(marcaAtual);
  const descLimpa = limparCelula(textoDescricao).replace(/\bsansung\b/gi, "Samsung");
  const combinado = `${tipo} ${marca} ${descLimpa}`.trim();

  if (!tipo && combinado) {
    for (const [regex, nomeTipo] of PADROES_TIPOS) {
      if (regex.test(combinado)) {
        tipo = nomeTipo;
        break;
      }
    }
  }
  if (!tipo && tipoPadraoAba) {
    tipo = tipoPadraoAba;
  }

  if (!marca && combinado) {
    for (const nomeMarca of MARCAS_CONHECIDAS) {
      const escapado = nomeMarca.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escapado}\\b`, "i");
      if (regex.test(combinado)) {
        marca = nomeMarca;
        break;
      }
    }
  }
  if (!marca && combinado) {
    for (const [regex, nomeMarca] of MARCAS_POR_MODELO) {
      if (regex.test(combinado)) {
        marca = nomeMarca;
        break;
      }
    }
  }

  return {
    tipo: tipo || "Outro",
    marca,
    modeloLimpo: descLimpa,
  };
}

function ehLinhaTotalOuCabecalhoRepetido(valoresLinha, patrimonio) {
  const patNorm = normalizarCabecalho(patrimonio);
  if (!patNorm) return true;
  if (
    [
      "patrimonio",
      "numero_de_inventario",
      "codigo",
      "plaqueta",
      "tombo",
      "tag",
      "total",
      "subtotal",
      "total_geral",
      "resumo",
    ].includes(patNorm)
  ) {
    return true;
  }
  const primeiro = normalizarCabecalho(valoresLinha[0]);
  if (
    /^(total|subtotal|total_geral|qtd|quantidade)/.test(primeiro) &&
    valoresLinha.filter((v) => limparCelula(v)).length <= 3
  ) {
    return true;
  }
  return false;
}

function detectarGruposExtrasNaLinha(cabecalhoLinha) {
  const gruposPorSufixo = new Map();
  for (let c = 0; c < cabecalhoLinha.length; c += 1) {
    const norm = normalizarCabecalho(cabecalhoLinha[c]);
    if (!norm) continue;
    const m = norm.match(/^(modelo|serial|numero_serie|n_serie|s_n|sn|patrimonio|plaqueta|tombo)_?(m\d+|\d+)$/);
    if (!m) continue;
    const base = m[1];
    const sufixo = m[2];
    if (!gruposPorSufixo.has(sufixo)) {
      gruposPorSufixo.set(sufixo, {
        sufixo,
        tipoPadrao: sufixo.startsWith("m") ? "Monitor" : "",
        modelo: null,
        numeroSerie: null,
        patrimonio: null,
      });
    }
    const g = gruposPorSufixo.get(sufixo);
    if (base === "modelo") g.modelo = c;
    else if (["serial", "numero_serie", "n_serie", "s_n", "sn"].includes(base)) g.numeroSerie = c;
    else if (["patrimonio", "plaqueta", "tombo"].includes(base)) g.patrimonio = c;
  }
  return Array.from(gruposPorSufixo.values()).filter((g) => g.patrimonio !== null);
}

/**
 * Parser nativo de CSV UTF-8 (RFC-4180) que preserva 100% dos acentos do GLPI
 * e detecta automaticamente delimitador ';' ou ','.
 */
export function parsearCsvParaMatriz(textoBruto) {
  const texto = String(textoBruto || "").replace(/^\ufeff/, "");
  const amostra = texto.slice(0, 4096);
  const delimitador = (amostra.match(/;/g) || []).length >= (amostra.match(/,/g) || []).length ? ";" : ",";

  const linhas = [];
  let linhaAtual = [];
  let celula = "";
  let emAspas = false;

  for (let i = 0; i < texto.length; i += 1) {
    const ch = texto[i];
    if (emAspas) {
      if (ch === '"') {
        if (texto[i + 1] === '"') {
          celula += '"';
          i += 1;
        } else {
          emAspas = false;
        }
      } else {
        celula += ch;
      }
    } else if (ch === '"') {
      emAspas = true;
    } else if (ch === delimitador) {
      linhaAtual.push(celula);
      celula = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && texto[i + 1] === "\n") i += 1;
      linhaAtual.push(celula);
      if (linhaAtual.some((c) => c.trim() !== "")) {
        linhas.push(linhaAtual);
      }
      linhaAtual = [];
      celula = "";
    } else {
      celula += ch;
    }
  }
  linhaAtual.push(celula);
  if (linhaAtual.some((c) => c.trim() !== "")) {
    linhas.push(linhaAtual);
  }
  return linhas;
}

function obterXlsx() {
  if (!window.XLSX) {
    throw new Error("Biblioteca local de planilhas (SheetJS) não carregou.");
  }
  return window.XLSX;
}

function sufixoDataArquivo() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}

function dispararDownload(blob, nomeArquivo) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export class PlanilhaServico {
  baixarModeloExcel() {
    const XLSX = obterXlsx();
    const linhas = [
      {
        Nome: "WKSREGISTRO001",
        Entidade: "SGRI > Escritório Regional Registro",
        Tipo: "Desktop",
        Fabricante: "Lenovo",
        Modelo: "ThinkCentre M75s Gen 2",
        "Número de inventário": "SDR 005631",
        Status: "Em Uso",
        "Usuário": "Maria Silva",
        "Número de serie": "PE08F3FA",
        "Última atualização": formatarDataGlpi(new Date().toISOString()),
        "Localização": "Escritório Regional de Governo Registro",
        "Conectividade - IP": "10.106.12.207",
      },
      {
        Nome: "NBKREGISTRO001",
        Entidade: "SGRI > Escritório Regional Registro",
        Tipo: "Notebook",
        Fabricante: "Lenovo",
        Modelo: "ThinkPad E14 Gen 2",
        "Número de inventário": "SDR 002077 SGRI 016669",
        Status: "Validar",
        "Usuário": "Vanessa Peres Muniz",
        "Número de serie": "PE087EGW",
        "Última atualização": formatarDataGlpi(new Date().toISOString()),
        "Localização": "Escritório Regional de Governo Registro",
        "Conectividade - IP": "10.106.12.196",
      },
    ];
    const pasta = XLSX.utils.book_new();
    const aba = XLSX.utils.json_to_sheet(linhas);
    XLSX.utils.book_append_sheet(pasta, aba, "GLPI");
    XLSX.writeFile(pasta, "modelo_padrao_glpi.xlsx");
  }

  /**
   * Exporta exatamente no padrão oficial do CSV do GLPI (12 colunas, ';', UTF-8 BOM, aspas),
   * pronto para reimportação direta no GLPI.
   */
  exportarGlpiCsv(equipamentos, rotuloFiltro = "inventario") {
    const cabecalho = [
      "Nome",
      "Entidade",
      "Tipo",
      "Fabricante",
      "Modelo",
      "Número de inventário",
      "Status",
      "Usuário",
      "Número de serie",
      "Última atualização",
      "Localização",
      "Conectividade - IP",
    ];
    const escaparCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const linhas = [cabecalho.map(escaparCsv).join(";")];

    for (const eq of this._ordenarPorNome(equipamentos)) {
      linhas.push(
        [
          eq.nome || eq.patrimonio,
          eq.entidade || "",
          eq.tipo || "",
          eq.marca || "",
          eq.modelo || "",
          eq.patrimonio || "",
          statusParaGlpiExportacao(eq.status),
          eq.responsavel || "",
          eq.numeroSerie || "",
          formatarDataGlpi(eq.atualizadoEm || eq.ultimaConferenciaEm || eq.criadoEm),
          eq.localizacao || "",
          eq.conectividadeIp || eq.rede || "",
        ]
          .map(escaparCsv)
          .join(";")
      );
    }

    const sufixoNome = normalizarCabecalho(rotuloFiltro) || "inventario";
    const blob = new Blob(["\ufeff" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    dispararDownload(blob, `glpi_${sufixoNome}_${sufixoDataArquivo()}.csv`);
  }

  _ordenarPorNome(lista) {
    return [...(lista || [])].sort((a, b) => {
      const nomeA = String(a.nome || a.patrimonio || "").trim();
      const nomeB = String(b.nome || b.patrimonio || "").trim();
      const cmpNome = nomeA.localeCompare(nomeB, "pt-BR", { numeric: true, sensitivity: "base" });
      if (cmpNome !== 0) return cmpNome;
      const patA = String(a.patrimonio || "").trim();
      const patB = String(b.patrimonio || "").trim();
      return patA.localeCompare(patB, "pt-BR", { numeric: true, sensitivity: "base" });
    });
  }

  exportarRegistrosLimposExcel(registros) {
    const XLSX = obterXlsx();
    const linhas = this._ordenarPorNome(registros).map((r) => ({
      Nome: r.nome || "",
      Entidade: r.entidade || "",
      Tipo: r.tipo,
      Fabricante: r.marca,
      Modelo: r.modelo,
      "Número de inventário": r.patrimonio,
      Status: r.status,
      "Usuário": r.responsavel,
      "Número de serie": r.numeroSerie,
      "Localização": r.localizacao,
      "Conectividade - IP": r.conectividadeIp || "",
      "Observações": r.observacoes,
    }));
    const pasta = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhas), "Equipamentos_GLPI");
    XLSX.writeFile(pasta, `planilha_limpa_glpi_${sufixoDataArquivo()}.xlsx`);
  }

  exportarInventarioExcel(equipamentos, movimentacoes, rotuloFiltro = "inventario") {
    const XLSX = obterXlsx();
    const linhasEq = this._ordenarPorNome(equipamentos).map((eq) => ({
      Nome: eq.nome,
      Entidade: eq.entidade,
      Tipo: eq.tipo,
      Fabricante: eq.marca,
      Modelo: eq.modelo,
      "Número de inventário": eq.patrimonio,
      Status: statusParaGlpiExportacao(eq.status),
      "Usuário": eq.responsavel,
      "Número de serie": eq.numeroSerie,
      "Última atualização": formatarDataGlpi(eq.atualizadoEm || eq.criadoEm),
      "Localização": eq.localizacao,
      "Conectividade - IP": eq.conectividadeIp,
      Rede: eq.rede,
      "Observações": eq.observacoes,
      "Última Conferência":
        eq.ultimaConferenciaStatus === "ok"
          ? "OK"
          : eq.ultimaConferenciaStatus === "divergente"
          ? "Divergente"
          : "",
      "Data Conferência": eq.ultimaConferenciaEm ? formatarDataHora(eq.ultimaConferenciaEm) : "",
    }));

    const linhasMov = movimentacoes.map((m) => ({
      "Data/Hora": formatarDataHora(m.criadoEm),
      "Patrimônio": m.patrimonio,
      Equipamento: m.equipamentoResumo,
      "Local Anterior": m.localAnterior,
      "Local Novo": m.localNovo,
      "Responsável Anterior": m.responsavelAnterior,
      "Responsável Novo": m.responsavelNovo,
      Motivo: m.motivo,
      "Registrado por": m.usuarioNome,
    }));

    const pasta = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhasEq), "Equipamentos");
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhasMov), "Movimentacoes");
    const sufixoNome = normalizarCabecalho(rotuloFiltro) || "inventario";
    XLSX.writeFile(pasta, `inventario_${sufixoNome}_${sufixoDataArquivo()}.xlsx`);
  }

  exportarInventarioCsv(equipamentos) {
    this.exportarGlpiCsv(equipamentos);
  }

  _filtrarItensConferencia(detalhe, { tipo = "", statusConferencia = "" } = {}) {
    const mapaConf = new Map(detalhe.conferidos.map((c) => [c.equipamentoId, c]));
    const vistos = new Set();
    const registros = [];

    for (const eq of this._ordenarPorNome(detalhe.esperados)) {
      vistos.add(eq.id);
      const item = mapaConf.get(eq.id) || null;
      const statusItem = item ? item.status : "pendente";
      registros.push({ eq, item, statusItem, foraDoFiltro: false });
    }

    for (const item of detalhe.conferidos) {
      if (vistos.has(item.equipamentoId)) continue;
      const eqFicticio = {
        id: item.equipamentoId,
        nome: "",
        entidade: "",
        tipo: "",
        marca: "",
        modelo: item.equipamentoResumo || "",
        patrimonio: item.patrimonio || "",
        status: "Em Uso",
        responsavel: "",
        numeroSerie: item.numeroSerieCadastrado || "",
        localizacao: item.localCadastrado || "",
        conectividadeIp: "",
        rede: "",
        atualizadoEm: item.conferidoEm,
        ultimaConferenciaEm: item.conferidoEm,
        criadoEm: item.conferidoEm,
      };
      registros.push({ eq: eqFicticio, item, statusItem: item.status, foraDoFiltro: true });
    }

    return registros.filter((r) => {
      const bateTipo = !tipo || equipamentoCombinaTipo(r.eq.tipo, tipo);
      const bateStatus = !statusConferencia || r.statusItem === statusConferencia;
      return bateTipo && bateStatus;
    });
  }

  exportarRelatorioConferenciaExcel(detalhe, { nomeRegional = "", tipo = "", statusConferencia = "" } = {}) {
    const XLSX = obterXlsx();
    const s = detalhe.sessao;
    const filtrados = this._filtrarItensConferencia(detalhe, { tipo, statusConferencia });
    if (filtrados.length === 0) {
      throw new Error("Nenhum equipamento encontrado para os filtros escolhidos nesta conferência.");
    }

    const linhas = filtrados.map(({ eq, item, foraDoFiltro }) => {
      let statusRotulo = "Pendente";
      if (item) {
        if (foraDoFiltro) {
          statusRotulo = item.status === "ok" ? "OK (fora do filtro)" : "Divergente (fora do filtro)";
        } else {
          statusRotulo = item.status === "ok" ? "OK" : "Divergente";
        }
      }
      return {
        Nome: eq.nome || "",
        "Número de inventário": eq.patrimonio || "",
        "Nº Série (Cadastrado)": eq.numeroSerie || "",
        Tipo: eq.tipo || "",
        "Marca/Modelo": [eq.marca, eq.modelo].filter(Boolean).join(" "),
        "Local Cadastrado": eq.localizacao || "",
        "Status Conferência": statusRotulo,
        "Nº Série Informado": item ? item.numeroSerieInformado : "",
        "Local Encontrado": item ? item.localEncontrado : "",
        "Observação": item ? item.observacao : "",
        "Conferido por": item ? item.usuarioNome : "",
        "Data/Hora": item && item.conferidoEm ? formatarDataHora(item.conferidoEm) : "",
      };
    });

    const rotuloStatus =
      statusConferencia === "ok"
        ? "Somente Conferidos OK"
        : statusConferencia === "divergente"
        ? "Somente Divergentes"
        : statusConferencia === "pendente"
        ? "Somente Pendentes"
        : "Todos (OK + Divergentes + Pendentes)";

    const qtdOk = filtrados.filter((r) => r.statusItem === "ok").length;
    const qtdDiv = filtrados.filter((r) => r.statusItem === "divergente").length;
    const qtdPend = filtrados.filter((r) => r.statusItem === "pendente").length;

    const linhasResumo = [
      { Campo: "Conferência", Valor: s.nome || `#${s.id}` },
      { Campo: "Regional", Valor: nomeRegional || "—" },
      { Campo: "Status da Sessão", Valor: s.estaAberta ? "Em andamento" : "Concluída" },
      { Campo: "Escopo da Conferência", Valor: s.rotuloTipoFiltro || "Todos os equipamentos" },
      { Campo: "Local Filtrado", Valor: s.localFiltro || "Todos os locais" },
      { Campo: "Filtro deste Relatório (Tipo)", Valor: formatarRotuloTipoFiltro(tipo) },
      { Campo: "Filtro deste Relatório (Resultado)", Valor: rotuloStatus },
      { Campo: "Criada por", Valor: s.criadoPorNome || "—" },
      { Campo: "Criada em", Valor: s.criadoEm ? formatarDataHora(s.criadoEm) : "—" },
      { Campo: "Concluída em", Valor: s.concluidaEm ? formatarDataHora(s.concluidaEm) : "—" },
      { Campo: "Itens neste Relatório", Valor: filtrados.length },
      { Campo: "Conferidos OK", Valor: qtdOk },
      { Campo: "Divergentes", Valor: qtdDiv },
      { Campo: "Pendentes", Valor: qtdPend },
      { Campo: "Progresso Geral da Sessão", Valor: s.percentualFormatado },
      { Campo: "Observações", Valor: s.observacoes || "" },
    ];

    const pasta = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhasResumo), "Resumo");
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhas), "Conferencia");
    const slugNome = (normalizarCabecalho(s.nome) || `sessao_${s.id}`).slice(0, 32);
    const slugTipo = tipo ? `_${normalizarCabecalho(formatarRotuloTipoFiltro(tipo)).slice(0, 20)}` : "";
    XLSX.writeFile(pasta, `conferencia_${slugNome}${slugTipo}_${sufixoDataArquivo()}.xlsx`);
    return filtrados.length;
  }

  exportarRelatorioConferenciaCsv(detalhe, { tipo = "", statusConferencia = "" } = {}) {
    const s = detalhe.sessao;
    const filtrados = this._filtrarItensConferencia(detalhe, { tipo, statusConferencia });
    if (filtrados.length === 0) {
      throw new Error("Nenhum equipamento encontrado para os filtros escolhidos nesta conferência.");
    }
    const equipamentos = filtrados.map((r) => r.eq);
    const slugNome = (normalizarCabecalho(s.nome) || `sessao_${s.id}`).slice(0, 28);
    const slugTipo = tipo ? `_${normalizarCabecalho(formatarRotuloTipoFiltro(tipo)).slice(0, 18)}` : "";
    this.exportarGlpiCsv(equipamentos, `conferencia_${slugNome}${slugTipo}`);
    return equipamentos.length;
  }

  // =========================================================================
  // ASSISTENTE INTELIGENTE DE IMPORTAÇÃO (GLPI CSV + EXCEL)
  // =========================================================================

  async carregarArquivoParaAnalise(arquivo) {
    const buffer = await arquivo.arrayBuffer();
    const ehCsv = arquivo.name.toLowerCase().endsWith(".csv");

    if (ehCsv) {
      let texto = new TextDecoder("utf-8").decode(buffer);
      // Fallback Windows-1252 caso um CSV antigo venha em ANSI sem UTF-8
      if (texto.includes("\ufffd")) {
        texto = new TextDecoder("windows-1252").decode(buffer);
      }
      const matriz = parsearCsvParaMatriz(texto);
      return {
        nomeArquivo: arquivo.name,
        abas: ["CSV"],
        pasta: { SheetNames: ["CSV"], _matrizesCsv: { CSV: matriz } },
      };
    }

    const XLSX = obterXlsx();
    const pasta = XLSX.read(buffer, { type: "array", raw: false });
    const abas = pasta.SheetNames || [];
    if (abas.length === 0) {
      throw new Error("A planilha não possui nenhuma aba.");
    }
    return {
      nomeArquivo: arquivo.name,
      abas,
      pasta,
    };
  }

  _obterMatrizAba(pasta, nomeAba) {
    if (pasta._matrizesCsv && pasta._matrizesCsv[nomeAba]) {
      return pasta._matrizesCsv[nomeAba];
    }
    const XLSX = obterXlsx();
    const aba = pasta.Sheets[nomeAba];
    if (!aba) return [];
    return XLSX.utils.sheet_to_json(aba, { header: 1, defval: "", blankrows: false });
  }

  ehAbaResumoOuVazia(pasta, nomeAba) {
    if (ABAS_IGNORADAS_AUTO.has(normalizarCabecalho(nomeAba))) return true;
    const matriz = this._obterMatrizAba(pasta, nomeAba);
    return matriz.length < 2;
  }

  analisarAba(pasta, nomeAba, linhaCabecalhoManual = null) {
    const matriz = this._obterMatrizAba(pasta, nomeAba);
    if (matriz.length === 0) {
      return {
        nomeAba,
        linhaCabecalho: 1,
        colunasOrigem: [],
        mapeamentoSugerido: {},
        gruposExtras: [],
        totalLinhasBrutas: 0,
      };
    }

    let indiceCabecalho = 0;
    if (linhaCabecalhoManual !== null && linhaCabecalhoManual >= 1) {
      indiceCabecalho = Math.min(linhaCabecalhoManual - 1, matriz.length - 1);
    } else {
      let melhorPontuacao = -1;
      const limiteBusca = Math.min(25, matriz.length);
      for (let r = 0; r < limiteBusca; r += 1) {
        const linha = matriz[r] || [];
        const naoVazias = linha.map(limparCelula).filter(Boolean);
        if (naoVazias.length === 0) continue;

        let apelidosReconhecidos = 0;
        let temPatrimonio = false;
        const vistos = new Set();
        for (const cel of naoVazias) {
          const norm = normalizarCabecalho(cel);
          const campo = APELIDOS_COLUNAS[norm];
          if (campo && !vistos.has(campo)) {
            vistos.add(campo);
            apelidosReconhecidos += 1;
            if (campo === "patrimonio") temPatrimonio = true;
          }
        }
        const pontuacao = apelidosReconhecidos * 10 + (temPatrimonio ? 15 : 0) + Math.min(naoVazias.length, 8);
        if (pontuacao > melhorPontuacao) {
          melhorPontuacao = pontuacao;
          indiceCabecalho = r;
        }
      }
    }

    const linhaCab = matriz[indiceCabecalho] || [];
    const maxCols = Math.max(
      linhaCab.length,
      ...matriz.slice(indiceCabecalho + 1, indiceCabecalho + 10).map((l) => (l || []).length)
    );

    const gruposExtras = detectarGruposExtrasNaLinha(linhaCab);
    const colunasDeGruposExtras = new Set();
    for (const g of gruposExtras) {
      if (g.modelo !== null) colunasDeGruposExtras.add(g.modelo);
      if (g.numeroSerie !== null) colunasDeGruposExtras.add(g.numeroSerie);
      if (g.patrimonio !== null) colunasDeGruposExtras.add(g.patrimonio);
    }

    const colunasOrigem = [];
    const mapeamentoSugerido = {
      nome: "",
      entidade: "",
      patrimonio: "",
      numeroPatrimonio: "",
      numeroSerie: "",
      tipo: "",
      marca: "",
      modelo: "",
      localizacao: "",
      responsavel: "",
      status: "",
      rede: "",
      conectividadeIp: "",
      observacoes: "",
    };

    const usados = new Set();
    for (let c = 0; c < maxCols; c += 1) {
      const tituloBruto = limparCelula(linhaCab[c]);
      const rotulo = tituloBruto || `Coluna ${c + 1}`;
      let amostra = "";
      for (let r = indiceCabecalho + 1; r < Math.min(matriz.length, indiceCabecalho + 15); r += 1) {
        const val = limparCelula((matriz[r] || [])[c]);
        if (val) {
          amostra = val.slice(0, 32);
          break;
        }
      }
      colunasOrigem.push({ indice: c, rotulo, amostra });

      if (colunasDeGruposExtras.has(c)) continue;

      const norm = normalizarCabecalho(tituloBruto);
      let campoDetectado = APELIDOS_COLUNAS[norm] || null;
      if (!campoDetectado && norm) {
        if (/inventar|patrim|plaquet|tombo|asset|etiquet/.test(norm)) campoDetectado = "patrimonio";
        else if (/serie|serial|service_tag/.test(norm)) campoDetectado = "numeroSerie";
        else if (/local|setor|sala|depto|depart|unid|filial|andar/.test(norm)) campoDetectado = "localizacao";
        else if (/respons|colab|usuar|func|portad/.test(norm)) campoDetectado = "responsavel";
        else if (/marca|fabric/.test(norm)) campoDetectado = "marca";
        else if (/model|desc|especif/.test(norm) && !usados.has("modelo")) campoDetectado = "modelo";
        else if (/tipo|categ|class/.test(norm)) campoDetectado = "tipo";
        else if (/status|situac|estado/.test(norm)) campoDetectado = "status";
        else if (/entidad/.test(norm)) campoDetectado = "entidade";
        else if (/conectividade|_ip$|^ip$/.test(norm)) campoDetectado = "conectividadeIp";
        else if (/rede|network/.test(norm)) campoDetectado = "rede";
        else if (/obs|nota|coment/.test(norm)) campoDetectado = "observacoes";
      }

      if (campoDetectado && !usados.has(campoDetectado)) {
        mapeamentoSugerido[campoDetectado] = String(c);
        usados.add(campoDetectado);
      }
    }

    return {
      nomeAba,
      linhaCabecalho: indiceCabecalho + 1,
      colunasOrigem,
      mapeamentoSugerido,
      gruposExtras,
      totalLinhasBrutas: Math.max(0, matriz.length - indiceCabecalho - 1),
    };
  }

  prepararDadosLimpos(pasta, opcoes) {
    const {
      nomeAba,
      todasAbas = false,
      linhaCabecalho = 1,
      mapeamento = {},
      incluirExtrasEmObs = true,
      padronizarTextos = true,
      extrairTipoMarca = true,
      desmembrarMultiEquipamentos = true,
      gerarProvisorioSemPatrimonio = true,
    } = opcoes;

    const abasCandidatas = todasAbas ? pasta.SheetNames : [nomeAba];
    const porPatrimonio = new Map();

    let totalLinhasLidas = 0;
    let ignoradasSemPatrimonio = 0;
    let duplicadasMescladas = 0;
    let equipamentosExtrasDesmembrados = 0;
    let codigosProvisoriosGerados = 0;
    let abasProcessadas = 0;
    const avisos = [];

    const registrarItem = (item) => {
      const chave = item.patrimonio.toLowerCase();
      const anterior = porPatrimonio.get(chave);
      if (anterior) {
        duplicadasMescladas += 1;
        porPatrimonio.set(chave, {
          nome: item.nome || anterior.nome,
          entidade: item.entidade || anterior.entidade,
          patrimonio: anterior.patrimonio,
          numeroSerie: item.numeroSerie || anterior.numeroSerie,
          tipo: item.tipo && item.tipo !== "Outro" ? item.tipo : anterior.tipo,
          marca: item.marca || anterior.marca,
          modelo: item.modelo || anterior.modelo,
          localizacao: item.localizacao || anterior.localizacao,
          responsavel: item.responsavel || anterior.responsavel,
          status: item.status || anterior.status,
          rede: item.rede || anterior.rede,
          conectividadeIp: item.conectividadeIp || anterior.conectividadeIp,
          observacoes: item.observacoes || anterior.observacoes,
        });
      } else {
        porPatrimonio.set(chave, item);
      }
    };

    for (const abaAtual of abasCandidatas) {
      if (todasAbas && this.ehAbaResumoOuVazia(pasta, abaAtual)) continue;

      const matriz = this._obterMatrizAba(pasta, abaAtual);
      if (matriz.length < 2) continue;

      let idxCab = linhaCabecalho - 1;
      let mapaAba = mapeamento;
      let gruposExtras = [];

      if (todasAbas && abaAtual !== nomeAba) {
        const analiseExtra = this.analisarAba(pasta, abaAtual, null);
        if (analiseExtra.mapeamentoSugerido.patrimonio === "" && analiseExtra.mapeamentoSugerido.numeroSerie === "") {
          continue;
        }
        idxCab = analiseExtra.linhaCabecalho - 1;
        mapaAba = analiseExtra.mapeamentoSugerido;
        gruposExtras = analiseExtra.gruposExtras;
      } else {
        gruposExtras = detectarGruposExtrasNaLinha(matriz[idxCab] || []);
      }

      abasProcessadas += 1;
      const cabecalhoLinha = matriz[idxCab] || [];
      const abaNorm = normalizarCabecalho(abaAtual);
      const tipoPadraoAba = ABAS_GENERICAS_SEM_TIPO.has(abaNorm) ? "" : limparCelula(abaAtual);

      const indicesConsumidos = new Set(
        Object.values(mapaAba)
          .filter((v) => v !== "" && v !== null && v !== undefined)
          .map((v) => Number(v))
      );
      for (const g of gruposExtras) {
        if (g.modelo !== null) indicesConsumidos.add(g.modelo);
        if (g.numeroSerie !== null) indicesConsumidos.add(g.numeroSerie);
        if (g.patrimonio !== null) indicesConsumidos.add(g.patrimonio);
      }

      const lerCampo = (linha, campo) => {
        const idx = mapaAba[campo];
        if (idx === "" || idx === null || idx === undefined) return "";
        return linha[Number(idx)];
      };

      for (let r = idxCab + 1; r < matriz.length; r += 1) {
        const linha = matriz[r] || [];
        if (!linha.some((c) => limparCelula(c) !== "")) continue;

        totalLinhasLidas += 1;

        const nomeGlpi = limparCelula(lerCampo(linha, "nome"));
        const entidadeGlpi = limparCelula(lerCampo(linha, "entidade"));
        const redeGlpi = limparCelula(lerCampo(linha, "rede"));
        const conectividadeIpGlpi = limparIps(lerCampo(linha, "conectividadeIp"));
        let localizacao = limparCelula(lerCampo(linha, "localizacao"));
        let responsavel = limparCelula(lerCampo(linha, "responsavel"));
        if (ehValorVazioSemantico(responsavel)) responsavel = "";
        const statusBruto = limparCelula(lerCampo(linha, "status"));
        let obsBase = limparCelula(lerCampo(linha, "observacoes"));

        if (padronizarTextos) {
          localizacao = padronizarNomeProprio(localizacao);
          responsavel = padronizarNomeProprio(responsavel);
        }

        const status = normalizarStatusGlpi(statusBruto, localizacao);

        if (incluirExtrasEmObs) {
          const extras = [];
          for (let c = 0; c < linha.length; c += 1) {
            if (indicesConsumidos.has(c)) continue;
            const nomeCol = limparCelula(cabecalhoLinha[c]);
            if (COLUNAS_IGNORAR_EM_OBS.has(normalizarCabecalho(nomeCol))) continue;
            const val = limparCelula(linha[c]);
            if (!val) continue;
            const nomeExib = !nomeCol || /^coluna\d+$/i.test(nomeCol) ? "Coletado por" : nomeCol;
            extras.push(`${nomeExib}: ${val}`);
          }
          if (extras.length > 0) {
            obsBase = obsBase ? `${obsBase} | ${extras.join(" | ")}` : extras.join(" | ");
          }
        }

        // --- 1) Equipamento Principal da Linha ---
        let patPrincipal = padronizarPatrimonio(
          lerCampo(linha, "patrimonio"),
          lerCampo(linha, "numeroPatrimonio")
        );
        let seriePrincipal = limparCodigo(lerCampo(linha, "numeroSerie"));
        if (ehValorVazioSemantico(seriePrincipal)) seriePrincipal = "";

        const modeloBruto = limparCelula(lerCampo(linha, "modelo"));
        const tipoBruto = limparCelula(lerCampo(linha, "tipo"));
        const marcaBruta = limparCelula(lerCampo(linha, "marca"));

        let linhaGerouAlgumItem = false;

        if (!patPrincipal && gerarProvisorioSemPatrimonio && seriePrincipal) {
          patPrincipal = `SEM-PAT-${seriePrincipal.toUpperCase()}`;
          codigosProvisoriosGerados += 1;
        }

        if (patPrincipal && !ehLinhaTotalOuCabecalhoRepetido(linha, patPrincipal)) {
          let tipo = tipoBruto;
          let marca = marcaBruta;
          let modelo = modeloBruto;

          if (extrairTipoMarca) {
            const inf = inferirTipoEMarca(modeloBruto, tipoBruto, marcaBruta, tipoPadraoAba);
            tipo = inf.tipo;
            marca = inf.marca;
            modelo = inf.modeloLimpo;
          } else {
            tipo = tipoBruto || tipoPadraoAba || "Outro";
          }

          registrarItem({
            nome: nomeGlpi,
            entidade: entidadeGlpi,
            patrimonio: patPrincipal,
            numeroSerie: seriePrincipal,
            tipo: tipo || "Outro",
            marca,
            modelo,
            localizacao,
            responsavel,
            status,
            rede: redeGlpi,
            conectividadeIp: conectividadeIpGlpi,
            observacoes: obsBase,
          });
          linhaGerouAlgumItem = true;
        }

        // --- 2) Equipamentos Extras na Mesma Linha (Monitor 1, Monitor 2, etc.) ---
        if (desmembrarMultiEquipamentos && gruposExtras.length > 0) {
          for (const g of gruposExtras) {
            let patExtra = padronizarPatrimonio(linha[g.patrimonio]);
            let serieExtra = g.numeroSerie !== null ? limparCodigo(linha[g.numeroSerie]) : "";
            if (ehValorVazioSemantico(serieExtra)) serieExtra = "";
            const modExtraBruto = g.modelo !== null ? limparCelula(linha[g.modelo]) : "";

            if (!patExtra && gerarProvisorioSemPatrimonio && serieExtra) {
              patExtra = `SEM-PAT-${serieExtra.toUpperCase()}`;
              codigosProvisoriosGerados += 1;
            }
            if (!patExtra || ehLinhaTotalOuCabecalhoRepetido(linha, patExtra)) continue;

            const infExtra = extrairTipoMarca
              ? inferirTipoEMarca(modExtraBruto, "", "", g.tipoPadrao)
              : { tipo: g.tipoPadrao || "Monitor", marca: "", modeloLimpo: modExtraBruto };

            const obsVinculo = patPrincipal
              ? `Vinculado ao ativo ${patPrincipal}${obsBase ? ` | ${obsBase}` : ""}`
              : obsBase;

            registrarItem({
              nome: "",
              entidade: entidadeGlpi,
              patrimonio: patExtra,
              numeroSerie: serieExtra,
              tipo: infExtra.tipo,
              marca: infExtra.marca,
              modelo: infExtra.modeloLimpo,
              localizacao,
              responsavel,
              status,
              rede: redeGlpi,
              conectividadeIp: conectividadeIpGlpi,
              observacoes: obsVinculo,
            });
            equipamentosExtrasDesmembrados += 1;
            linhaGerouAlgumItem = true;
          }
        }

        if (!linhaGerouAlgumItem) {
          ignoradasSemPatrimonio += 1;
          if (avisos.length < 15) {
            avisos.push(`Aba "${abaAtual}", linha ${r + 1}: ignorada (sem patrimônio nem serial).`);
          }
        }
      }
    }

    const registrosValidos = Array.from(porPatrimonio.values());
    return {
      registrosValidos,
      abasProcessadas,
      totalLinhasLidas,
      ignoradasSemPatrimonio,
      duplicadasMescladas,
      equipamentosExtrasDesmembrados,
      codigosProvisoriosGerados,
      avisos,
      previa: registrosValidos.slice(0, 8),
    };
  }

  async importarRegistrosPreparados(
    registrosValidos,
    { atualizarExistentes = true, nomeArquivo = "planilha.csv", regionalId, entidadePadrao = "" },
    equipamentoServico,
    usuarioId,
    aoProgresso = null
  ) {
    const informar = (msg) => {
      if (typeof aoProgresso === "function") aoProgresso(msg);
    };

    const regId = Number(regionalId);
    if (!regId) throw new Error("Regional ativa não identificada para importação.");

    informar("Carregando base da regional...");
    const existentes = await equipamentoServico.listarTodosEquipamentos({ regionalId: regId });
    const mapaExistentes = new Map(existentes.map((e) => [e.patrimonio.toLowerCase(), e]));

    const listaNovos = [];
    const filaAtualizacoes = [];
    let ignorados = 0;
    const erros = [];

    for (const reg of registrosValidos) {
      const chave = reg.patrimonio.toLowerCase();
      const atual = mapaExistentes.get(chave);
      if (atual) {
        if (!atualizarExistentes) {
          ignorados += 1;
        } else {
          filaAtualizacoes.push({ atual, registro: reg });
        }
      } else {
        const modelo = new Equipamento({
          ...reg,
          entidade: reg.entidade || entidadePadrao || "",
        });
        listaNovos.push({ ...modelo.paraBanco(regId), criado_por_id: usuarioId });
      }
    }

    let criados = 0;
    const TAMANHO_LOTE = 200;

    for (let i = 0; i < listaNovos.length; i += TAMANHO_LOTE) {
      const lote = listaNovos.slice(i, i + TAMANHO_LOTE);
      informar(`Inserindo novos (${Math.min(i + lote.length, listaNovos.length)}/${listaNovos.length})...`);
      try {
        await equipamentoServico.inserirEmLote(lote);
        criados += lote.length;
      } catch {
        for (const item of lote) {
          try {
            await equipamentoServico.inserirEmLote([item]);
            criados += 1;
          } catch (errItem) {
            erros.push(`Patrimônio ${item.patrimonio}: ${errItem.message}`);
          }
        }
      }
    }

    let atualizados = 0;
    const movimentacoesParaGravar = [];
    const CONCORRENCIA = 20;

    for (let i = 0; i < filaAtualizacoes.length; i += CONCORRENCIA) {
      const grupo = filaAtualizacoes.slice(i, i + CONCORRENCIA);
      informar(`Atualizando (${Math.min(i + grupo.length, filaAtualizacoes.length)}/${filaAtualizacoes.length})...`);

      await Promise.all(
        grupo.map(async ({ atual, registro }) => {
          const novoModelo = new Equipamento({
            nome: registro.nome || atual.nome,
            entidade: registro.entidade || atual.entidade || entidadePadrao || "",
            patrimonio: atual.patrimonio,
            numeroSerie: registro.numeroSerie || atual.numeroSerie,
            tipo: registro.tipo && registro.tipo !== "Outro" ? registro.tipo : atual.tipo,
            marca: registro.marca || atual.marca,
            modelo: registro.modelo || atual.modelo,
            localizacao: registro.localizacao || atual.localizacao,
            responsavel: registro.responsavel || atual.responsavel,
            status: registro.status || atual.status,
            rede: registro.rede || atual.rede,
            conectividadeIp: registro.conectividadeIp || atual.conectividadeIp,
            observacoes: registro.observacoes || atual.observacoes,
          });
          try {
            await equipamentoServico.atualizarCamposSemHistorico(atual.id, novoModelo.paraBanco(regId));
            atualizados += 1;
            if (novoModelo.localizacao !== atual.localizacao || novoModelo.responsavel !== atual.responsavel) {
              movimentacoesParaGravar.push({
                regional_id: regId,
                equipamento_id: atual.id,
                local_anterior: atual.localizacao || "",
                local_novo: novoModelo.localizacao,
                responsavel_anterior: atual.responsavel || "",
                responsavel_novo: novoModelo.responsavel,
                motivo: `Atualizado via importação (${nomeArquivo})`,
                usuario_id: usuarioId,
              });
            }
          } catch (errUpd) {
            erros.push(`Patrimônio ${atual.patrimonio}: ${errUpd.message}`);
          }
        })
      );
    }

    for (let i = 0; i < movimentacoesParaGravar.length; i += TAMANHO_LOTE) {
      const loteMov = movimentacoesParaGravar.slice(i, i + TAMANHO_LOTE);
      informar(
        `Registrando movimentações (${Math.min(i + loteMov.length, movimentacoesParaGravar.length)}/${movimentacoesParaGravar.length})...`
      );
      await equipamentoServico.registrarMovimentacoesEmLote(loteMov);
    }

    return {
      totalProcessado: registrosValidos.length,
      criados,
      atualizados,
      ignorados,
      erros: erros.slice(0, 25),
    };
  }
}
