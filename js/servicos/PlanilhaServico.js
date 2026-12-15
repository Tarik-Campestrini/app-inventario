import { formatarDataHora } from "../nucleo/utilitarios.js";
import { Equipamento } from "../modelos/Equipamento.js";

const APELIDOS_COLUNAS = {
  // Patrimônio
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

  // Número de Série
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

  // Tipo / Categoria
  tipo: "tipo",
  tipo_equipamento: "tipo",
  tipo_de_equipamento: "tipo",
  categoria: "tipo",
  classe: "tipo",
  grupo: "tipo",
  equipamento: "tipo",
  item: "tipo",
  especie: "tipo",

  // Marca / Fabricante
  marca: "marca",
  fabricante: "marca",
  brand: "marca",
  manufacturer: "marca",

  // Modelo / Descrição
  modelo: "modelo",
  model: "modelo",
  descricao: "modelo",
  descricao_equipamento: "modelo",
  descricao_do_equipamento: "modelo",
  descricao_do_bem: "modelo",
  desc: "modelo",
  especificacao: "modelo",
  configuracao: "modelo",
  nome_equipamento: "modelo",
  hostname: "modelo",

  // Localização / Setor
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

  // Responsável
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

  // Status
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

const PADROES_TIPOS = [
  [/\b(notebook|laptop|ultrabook|macbook|chromebook|thinkpad|latitude|inspiron|vostro|elitebook|probook|ideapad|vivobook|zenbook)\b/i, "Notebook"],
  [/\b(desktop|computador|microcomputador|cpu|pc|workstation|optiplex|thinkcentre|elitedesk|prodesk|all[\s-]*in[\s-]*one|aio|imac|mac\s*mini)\b/i, "Desktop"],
  [/\b(monitor|tela|display)\b/i, "Monitor"],
  [/\b(impressora|multifuncional|scanner|escaner|plotter|etiquetadora|termica|laserjet|ecotank)\b/i, "Impressora"],
  [/\b(nobreak|no[\s-]*break|ups|estabilizador)\b/i, "Nobreak"],
  [/\b(switch|hub)\b/i, "Switch"],
  [/\b(roteador|router|access\s*point|ap\b|mikrotik|unifi|modem|firewall)\b/i, "Roteador"],
  [/\b(servidor|server|poweredge|proliant|storage|nas|rack)\b/i, "Servidor"],
  [/\b(celular|smartphone|iphone|tablet|ipad|coletor)\b/i, "Celular/Tablet"],
  [/\b(telefone|ramal|voip|headset|webcam|teclado|mouse|dock|docking|projetor|tv|televisor|leitor|camera|cftv)\b/i, "Periférico"],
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
];

const SIGLAS_MAIUSCULAS = new Set([
  "TI",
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

function padronizarNomeProprio(texto) {
  const limpo = limparCelula(texto);
  if (!limpo) return "";
  // Só reescreve capitalização se estiver tudo em maiúsculas ou tudo em minúsculas
  const tudoMaiusculo = limpo === limpo.toUpperCase() && /[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(limpo);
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

function normalizarStatus(valor) {
  const raw = normalizarCabecalho(valor);
  if (!raw) return "Ativo";
  if (/baix|descart|sucat|inativ|doad|perdid|roub|furt|extrav|alien/.test(raw)) return "Baixado";
  if (/manut|defeit|quebr|consert|repar|assist|garant|avari|danif|problema/.test(raw)) return "Em manutenção";
  if (/estoq|dispon|reserv|parad|guard|almox|sem_uso|livre|novo/.test(raw)) return "Em estoque";
  if (/ativ|uso|func|operac|ok|aloc|prod|bom|otim/.test(raw)) return "Ativo";
  return "Ativo";
}

function inferirTipoEMarca(textoDescricao, tipoAtual, marcaAtual) {
  let tipo = limparCelula(tipoAtual);
  let marca = limparCelula(marcaAtual);
  const combinado = `${tipo} ${marca} ${limparCelula(textoDescricao)}`.trim();

  if (!tipo && combinado) {
    for (const [regex, nomeTipo] of PADROES_TIPOS) {
      if (regex.test(combinado)) {
        tipo = nomeTipo;
        break;
      }
    }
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

  return {
    tipo: tipo || "Outro",
    marca,
  };
}

function ehLinhaTotalOuCabecalhoRepetido(valoresLinha, patrimonio) {
  const patNorm = normalizarCabecalho(patrimonio);
  if (!patNorm) return true;
  if (["patrimonio", "codigo", "plaqueta", "tombo", "tag", "total", "subtotal", "total_geral", "resumo"].includes(patNorm)) {
    return true;
  }
  const primeiro = normalizarCabecalho(valoresLinha[0]);
  if (/^(total|subtotal|total_geral|qtd|quantidade)/.test(primeiro) && valoresLinha.filter((v) => limparCelula(v)).length <= 3) {
    return true;
  }
  return false;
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
        "Patrimônio": "PAT-0001",
        "Número de Série": "SN-5CD1234ABC",
        Tipo: "Notebook",
        Marca: "Dell",
        Modelo: "Latitude 5430",
        "Localização": "TI - Sala 102",
        "Responsável": "Maria Silva",
        Status: "Ativo",
        "Observações": "Carregador original incluso",
      },
      {
        "Patrimônio": "PAT-0002",
        "Número de Série": "CN-0X9876-54321",
        Tipo: "Monitor",
        Marca: "LG",
        Modelo: "24MK430H",
        "Localização": "Financeiro",
        "Responsável": "João Souza",
        Status: "Ativo",
        "Observações": "",
      },
    ];
    const pasta = XLSX.utils.book_new();
    const aba = XLSX.utils.json_to_sheet(linhas);
    XLSX.utils.book_append_sheet(pasta, aba, "Equipamentos");
    XLSX.writeFile(pasta, "modelo_importacao_inventario.xlsx");
  }

  exportarRegistrosLimposExcel(registros) {
    const XLSX = obterXlsx();
    const linhas = registros.map((r) => ({
      "Patrimônio": r.patrimonio,
      "Número de Série": r.numeroSerie,
      Tipo: r.tipo,
      Marca: r.marca,
      Modelo: r.modelo,
      "Localização": r.localizacao,
      "Responsável": r.responsavel,
      Status: r.status,
      "Observações": r.observacoes,
    }));
    const pasta = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhas), "Equipamentos_Limpos");
    XLSX.writeFile(pasta, `planilha_limpa_inventario_${sufixoDataArquivo()}.xlsx`);
  }

  exportarInventarioExcel(equipamentos, movimentacoes) {
    const XLSX = obterXlsx();
    const linhasEq = equipamentos.map((eq) => ({
      "Patrimônio": eq.patrimonio,
      "Número de Série": eq.numeroSerie,
      Tipo: eq.tipo,
      Marca: eq.marca,
      Modelo: eq.modelo,
      "Localização": eq.localizacao,
      "Responsável": eq.responsavel,
      Status: eq.status,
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
    XLSX.writeFile(pasta, `inventario_ti_${sufixoDataArquivo()}.xlsx`);
  }

  exportarInventarioCsv(equipamentos) {
    const cabecalho = [
      "Patrimônio",
      "Número de Série",
      "Tipo",
      "Marca",
      "Modelo",
      "Localização",
      "Responsável",
      "Status",
      "Observações",
      "Última Conferência",
      "Data Conferência",
    ];
    const escaparCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const linhas = [cabecalho.map(escaparCsv).join(";")];
    for (const eq of equipamentos) {
      const conf =
        eq.ultimaConferenciaStatus === "ok"
          ? "OK"
          : eq.ultimaConferenciaStatus === "divergente"
          ? "Divergente"
          : "";
      linhas.push(
        [
          eq.patrimonio,
          eq.numeroSerie,
          eq.tipo,
          eq.marca,
          eq.modelo,
          eq.localizacao,
          eq.responsavel,
          eq.status,
          eq.observacoes,
          conf,
          eq.ultimaConferenciaEm ? formatarDataHora(eq.ultimaConferenciaEm) : "",
        ]
          .map(escaparCsv)
          .join(";")
      );
    }
    const blob = new Blob(["\ufeff" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    dispararDownload(blob, `inventario_ti_${sufixoDataArquivo()}.csv`);
  }

  exportarRelatorioConferenciaExcel(detalhe) {
    const XLSX = obterXlsx();
    const mapaConf = new Map(detalhe.conferidos.map((c) => [c.equipamentoId, c]));
    const vistos = new Set();
    const linhas = [];

    for (const eq of detalhe.esperados) {
      vistos.add(eq.id);
      const item = mapaConf.get(eq.id);
      linhas.push({
        "Patrimônio": eq.patrimonio,
        "Nº Série (Cadastrado)": eq.numeroSerie,
        Tipo: eq.tipo,
        "Marca/Modelo": [eq.marca, eq.modelo].filter(Boolean).join(" "),
        "Local Cadastrado": eq.localizacao,
        "Status Conferência": item ? (item.status === "ok" ? "OK" : "Divergente") : "Pendente",
        "Nº Série Informado": item ? item.numeroSerieInformado : "",
        "Local Encontrado": item ? item.localEncontrado : "",
        "Observação": item ? item.observacao : "",
        "Conferido por": item ? item.usuarioNome : "",
        "Data/Hora": item ? formatarDataHora(item.conferidoEm) : "",
      });
    }

    for (const item of detalhe.conferidos) {
      if (vistos.has(item.equipamentoId)) continue;
      linhas.push({
        "Patrimônio": item.patrimonio,
        "Nº Série (Cadastrado)": item.numeroSerieCadastrado,
        Tipo: "",
        "Marca/Modelo": item.equipamentoResumo,
        "Local Cadastrado": item.localCadastrado,
        "Status Conferência": item.status === "ok" ? "OK (fora do filtro)" : "Divergente (fora do filtro)",
        "Nº Série Informado": item.numeroSerieInformado,
        "Local Encontrado": item.localEncontrado,
        "Observação": item.observacao,
        "Conferido por": item.usuarioNome,
        "Data/Hora": item.conferidoEm ? formatarDataHora(item.conferidoEm) : "",
      });
    }

    const pasta = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhas), "Conferencia");
    XLSX.writeFile(pasta, `conferencia_${detalhe.sessao.id}_${sufixoDataArquivo()}.xlsx`);
  }

  // =========================================================================
  // ASSISTENTE INTELIGENTE DE IMPORTAÇÃO (LIMPEZA + MAPEAMENTO + PRÉVIA)
  // =========================================================================

  async carregarArquivoParaAnalise(arquivo) {
    const XLSX = obterXlsx();
    const buffer = await arquivo.arrayBuffer();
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
    const XLSX = obterXlsx();
    const aba = pasta.Sheets[nomeAba];
    if (!aba) return [];
    return XLSX.utils.sheet_to_json(aba, { header: 1, defval: "", blankrows: false });
  }

  /**
   * Detecta automaticamente em qual linha está o cabeçalho real e sugere o mapeamento de colunas.
   */
  analisarAba(pasta, nomeAba, linhaCabecalhoManual = null) {
    const matriz = this._obterMatrizAba(pasta, nomeAba);
    if (matriz.length === 0) {
      return {
        nomeAba,
        linhaCabecalho: 1,
        colunasOrigem: [],
        mapeamentoSugerido: {},
        totalLinhasBrutas: 0,
      };
    }

    let indiceCabecalho = 0;
    if (linhaCabecalhoManual !== null && linhaCabecalhoManual >= 1) {
      indiceCabecalho = Math.min(linhaCabecalhoManual - 1, matriz.length - 1);
    } else {
      // Pontua as primeiras 25 linhas para achar o cabeçalho real (mesmo se houver títulos/linhas vazias no topo)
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

    const colunasOrigem = [];
    const mapeamentoSugerido = {
      patrimonio: "",
      numeroSerie: "",
      tipo: "",
      marca: "",
      modelo: "",
      localizacao: "",
      responsavel: "",
      status: "",
      observacoes: "",
    };

    const usados = new Set();
    for (let c = 0; c < maxCols; c += 1) {
      const tituloBruto = limparCelula(linhaCab[c]);
      const rotulo = tituloBruto || `Coluna ${c + 1}`;
      // Pega uma amostra do primeiro valor não vazio abaixo do cabeçalho
      let amostra = "";
      for (let r = indiceCabecalho + 1; r < Math.min(matriz.length, indiceCabecalho + 15); r += 1) {
        const val = limparCelula((matriz[r] || [])[c]);
        if (val) {
          amostra = val.slice(0, 32);
          break;
        }
      }
      colunasOrigem.push({ indice: c, rotulo, amostra });

      const norm = normalizarCabecalho(tituloBruto);
      let campoDetectado = APELIDOS_COLUNAS[norm] || null;
      // Busca parcial caso o cabeçalho seja composto (ex.: "Patrimônio TI", "Nº Série Fabricante")
      if (!campoDetectado && norm) {
        if (/patrim|plaquet|tombo|asset|etiquet/.test(norm)) campoDetectado = "patrimonio";
        else if (/serie|serial|service_tag/.test(norm)) campoDetectado = "numeroSerie";
        else if (/local|setor|sala|depto|depart|unid|filial|andar/.test(norm)) campoDetectado = "localizacao";
        else if (/respons|colab|usuar|func|portad/.test(norm)) campoDetectado = "responsavel";
        else if (/marca|fabric/.test(norm)) campoDetectado = "marca";
        else if (/model|desc|especif|equip/.test(norm) && !usados.has("modelo")) campoDetectado = "modelo";
        else if (/tipo|categ|class/.test(norm)) campoDetectado = "tipo";
        else if (/status|situac|estado/.test(norm)) campoDetectado = "status";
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
      totalLinhasBrutas: Math.max(0, matriz.length - indiceCabecalho - 1),
    };
  }

  /**
   * Limpa, normaliza, extrai Tipo/Marca, mescla duplicados e gera prévia antes de gravar no banco.
   */
  prepararDadosLimpos(pasta, opcoes) {
    const {
      nomeAba,
      todasAbas = false,
      linhaCabecalho = 1,
      mapeamento = {},
      incluirExtrasEmObs = true,
      padronizarTextos = true,
      extrairTipoMarca = true,
    } = opcoes;

    const abasParaLer = todasAbas ? pasta.SheetNames : [nomeAba];
    const porPatrimonio = new Map();

    let totalLinhasLidas = 0;
    let ignoradasVazias = 0;
    let ignoradasSemPatrimonio = 0;
    let duplicadasMescladas = 0;
    const avisos = [];

    for (const abaAtual of abasParaLer) {
      const matriz = this._obterMatrizAba(pasta, abaAtual);
      if (matriz.length === 0) continue;

      let idxCab = linhaCabecalho - 1;
      let mapaAba = mapeamento;

      // Se o usuário marcou "Todas as abas", reanalisa automaticamente o cabeçalho de abas diferentes da principal
      if (todasAbas && abaAtual !== nomeAba) {
        const analiseExtra = this.analisarAba(pasta, abaAtual, null);
        idxCab = analiseExtra.linhaCabecalho - 1;
        mapaAba = analiseExtra.mapeamentoSugerido;
      }

      const cabecalhoLinha = matriz[idxCab] || [];
      const indicesMapeados = new Set(
        Object.values(mapaAba)
          .filter((v) => v !== "" && v !== null && v !== undefined)
          .map((v) => Number(v))
      );

      const lerCampo = (linha, campo) => {
        const idx = mapaAba[campo];
        if (idx === "" || idx === null || idx === undefined) return "";
        return linha[Number(idx)];
      };

      for (let r = idxCab + 1; r < matriz.length; r += 1) {
        const linha = matriz[r] || [];
        const temAlgumValor = linha.some((c) => limparCelula(c) !== "");
        if (!temAlgumValor) {
          ignoradasVazias += 1;
          continue;
        }

        totalLinhasLidas += 1;
        const patrimonio = limparCodigo(lerCampo(linha, "patrimonio"));
        if (!patrimonio || ehLinhaTotalOuCabecalhoRepetido(linha, patrimonio)) {
          ignoradasSemPatrimonio += 1;
          if (avisos.length < 15) {
            avisos.push(`Aba "${abaAtual}", linha ${r + 1}: ignorada (sem patrimônio válido).`);
          }
          continue;
        }

        let numeroSerie = limparCodigo(lerCampo(linha, "numeroSerie"));
        let tipo = limparCelula(lerCampo(linha, "tipo"));
        let marca = limparCelula(lerCampo(linha, "marca"));
        let modelo = limparCelula(lerCampo(linha, "modelo"));
        let localizacao = limparCelula(lerCampo(linha, "localizacao"));
        let responsavel = limparCelula(lerCampo(linha, "responsavel"));
        const statusBruto = limparCelula(lerCampo(linha, "status"));
        let observacoes = limparCelula(lerCampo(linha, "observacoes"));

        if (extrairTipoMarca) {
          const inferido = inferirTipoEMarca(modelo, tipo, marca);
          tipo = inferido.tipo;
          marca = inferido.marca;
        } else {
          tipo = tipo || "Outro";
        }

        if (padronizarTextos) {
          localizacao = padronizarNomeProprio(localizacao);
          responsavel = padronizarNomeProprio(responsavel);
          if (tipo === tipo.toUpperCase() || tipo === tipo.toLowerCase()) {
            tipo = padronizarNomeProprio(tipo);
          }
        }

        const status = normalizarStatus(statusBruto);

        if (incluirExtrasEmObs) {
          const extras = [];
          for (let c = 0; c < linha.length; c += 1) {
            if (indicesMapeados.has(c)) continue;
            const val = limparCelula(linha[c]);
            if (!val) continue;
            const nomeCol = limparCelula(cabecalhoLinha[c]) || `Col${c + 1}`;
            extras.push(`${nomeCol}: ${val}`);
          }
          if (todasAbas && abasParaLer.length > 1) {
            extras.push(`Aba: ${abaAtual}`);
          }
          if (extras.length > 0) {
            observacoes = observacoes ? `${observacoes} | ${extras.join(" | ")}` : extras.join(" | ");
          }
        }

        const chave = patrimonio.toLowerCase();
        const anterior = porPatrimonio.get(chave);
        if (anterior) {
          duplicadasMescladas += 1;
          // Mescla preservando qualquer campo preenchido
          porPatrimonio.set(chave, {
            patrimonio: anterior.patrimonio,
            numeroSerie: numeroSerie || anterior.numeroSerie,
            tipo: tipo && tipo !== "Outro" ? tipo : anterior.tipo,
            marca: marca || anterior.marca,
            modelo: modelo || anterior.modelo,
            localizacao: localizacao || anterior.localizacao,
            responsavel: responsavel || anterior.responsavel,
            status: statusBruto ? status : anterior.status,
            observacoes: observacoes || anterior.observacoes,
          });
        } else {
          porPatrimonio.set(chave, {
            patrimonio,
            numeroSerie,
            tipo: tipo || "Outro",
            marca,
            modelo,
            localizacao,
            responsavel,
            status,
            observacoes,
          });
        }
      }
    }

    const registrosValidos = Array.from(porPatrimonio.values());
    return {
      registrosValidos,
      totalLinhasLidas,
      ignoradasVazias,
      ignoradasSemPatrimonio,
      duplicadasMescladas,
      avisos,
      previa: registrosValidos.slice(0, 5),
    };
  }

  /**
   * Grava os registros já limpos e validados em lotes de 200 (suporta 2.000+ linhas em segundos).
   */
  async importarRegistrosPreparados(
    registrosValidos,
    { atualizarExistentes = true, nomeArquivo = "planilha.xlsx" },
    equipamentoServico,
    usuarioId,
    aoProgresso = null
  ) {
    const informar = (msg) => {
      if (typeof aoProgresso === "function") aoProgresso(msg);
    };

    informar("Carregando base existente...");
    const existentes = await equipamentoServico.listarTodosEquipamentos();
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
        const modelo = new Equipamento(reg);
        listaNovos.push({ ...modelo.paraBanco(), criado_por_id: usuarioId });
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
            patrimonio: atual.patrimonio,
            numeroSerie: registro.numeroSerie || atual.numeroSerie,
            tipo: registro.tipo && registro.tipo !== "Outro" ? registro.tipo : atual.tipo,
            marca: registro.marca || atual.marca,
            modelo: registro.modelo || atual.modelo,
            localizacao: registro.localizacao || atual.localizacao,
            responsavel: registro.responsavel || atual.responsavel,
            status: registro.status || atual.status,
            observacoes: registro.observacoes || atual.observacoes,
          });
          try {
            await equipamentoServico.atualizarCamposSemHistorico(atual.id, novoModelo.paraBanco());
            atualizados += 1;
            if (novoModelo.localizacao !== atual.localizacao || novoModelo.responsavel !== atual.responsavel) {
              movimentacoesParaGravar.push({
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
