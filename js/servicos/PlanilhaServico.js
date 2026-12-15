import { formatarDataHora } from "../nucleo/utilitarios.js";
import { Equipamento } from "../modelos/Equipamento.js";

const APELIDOS_COLUNAS = {
  patrimonio: "patrimonio",
  codigo: "patrimonio",
  codigo_de_barras: "patrimonio",
  cod_patrimonio: "patrimonio",
  etiqueta: "patrimonio",
  tag: "patrimonio",
  numero_de_serie: "numeroSerie",
  numero_serie: "numeroSerie",
  n_serie: "numeroSerie",
  num_serie: "numeroSerie",
  serial: "numeroSerie",
  serial_number: "numeroSerie",
  sn: "numeroSerie",
  tipo: "tipo",
  categoria: "tipo",
  equipamento: "tipo",
  marca: "marca",
  fabricante: "marca",
  modelo: "modelo",
  localizacao: "localizacao",
  local: "localizacao",
  setor: "localizacao",
  sala: "localizacao",
  departamento: "localizacao",
  responsavel: "responsavel",
  usuario: "responsavel",
  colaborador: "responsavel",
  status: "status",
  situacao: "status",
  estado: "status",
  observacoes: "observacoes",
  observacao: "observacoes",
  obs: "observacoes",
  notas: "observacoes",
};

const STATUS_VALIDOS = new Set(["Ativo", "Em manutenção", "Em estoque", "Baixado"]);

function normalizarCabecalho(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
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
        "Data/Hora": formatarDataHora(item.conferidoEm),
      });
    }

    const pasta = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhas), "Conferencia");
    XLSX.writeFile(pasta, `conferencia_${detalhe.sessao.id}_${sufixoDataArquivo()}.xlsx`);
  }

  /**
   * Importação otimizada em lotes (suporta facilmente 2.000+ linhas em poucos segundos).
   */
  async importarPlanilha(arquivo, atualizarExistentes, equipamentoServico, usuarioId, aoProgresso = null) {
    const XLSX = obterXlsx();
    const informar = (msg) => {
      if (typeof aoProgresso === "function") aoProgresso(msg);
    };

    informar("Lendo arquivo...");
    const buffer = await arquivo.arrayBuffer();
    const pasta = XLSX.read(buffer, { type: "array" });
    const primeiraAba = pasta.Sheets[pasta.SheetNames[0]];
    const linhasBrutas = XLSX.utils.sheet_to_json(primeiraAba, { defval: "" });

    informar("Carregando base existente...");
    const existentes = await equipamentoServico.listarTodosEquipamentos();
    const mapaExistentes = new Map(existentes.map((e) => [e.patrimonio.toLowerCase(), e]));

    const novosPorChave = new Map();
    const filaAtualizacoes = [];
    let ignorados = 0;
    const erros = [];

    for (let i = 0; i < linhasBrutas.length; i += 1) {
      const linhaNum = i + 2;
      const bruta = linhasBrutas[i];
      const registro = {};

      for (const [chave, valor] of Object.entries(bruta)) {
        const campo = APELIDOS_COLUNAS[normalizarCabecalho(chave)];
        if (campo) {
          registro[campo] = String(valor ?? "").trim();
        }
      }

      if (!registro.patrimonio) {
        erros.push(`Linha ${linhaNum}: coluna 'Patrimônio' vazia.`);
        continue;
      }

      if (registro.status && !STATUS_VALIDOS.has(registro.status)) {
        registro.status = "Ativo";
      }

      const chavePat = registro.patrimonio.toLowerCase();
      const atual = mapaExistentes.get(chavePat);

      if (atual) {
        if (!atualizarExistentes) {
          ignorados += 1;
          continue;
        }
        filaAtualizacoes.push({ atual, registro, linhaNum });
      } else {
        const modelo = new Equipamento({
          patrimonio: registro.patrimonio,
          numeroSerie: registro.numeroSerie || "",
          tipo: registro.tipo || "Outro",
          marca: registro.marca || "",
          modelo: registro.modelo || "",
          localizacao: registro.localizacao || "",
          responsavel: registro.responsavel || "",
          status: registro.status || "Ativo",
          observacoes: registro.observacoes || "",
        });
        // Se houver patrimônio repetido na própria planilha, prevalece a última linha
        novosPorChave.set(chavePat, { ...modelo.paraBanco(), criado_por_id: usuarioId });
      }
    }

    // 1. Inserir novos equipamentos em lotes de 200
    const listaNovos = Array.from(novosPorChave.values());
    let criados = 0;
    const TAMANHO_LOTE = 200;

    for (let i = 0; i < listaNovos.length; i += TAMANHO_LOTE) {
      const lote = listaNovos.slice(i, i + TAMANHO_LOTE);
      informar(`Inserindo novos (${Math.min(i + lote.length, listaNovos.length)}/${listaNovos.length})...`);
      try {
        await equipamentoServico.inserirEmLote(lote);
        criados += lote.length;
      } catch {
        // Fallback linha a linha somente para o lote que falhou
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

    // 2. Atualizar existentes em pacotes paralelos de 20 e agrupar movimentações em lote
    let atualizados = 0;
    const movimentacoesParaGravar = [];
    const CONCORRENCIA = 20;

    for (let i = 0; i < filaAtualizacoes.length; i += CONCORRENCIA) {
      const grupo = filaAtualizacoes.slice(i, i + CONCORRENCIA);
      informar(`Atualizando (${Math.min(i + grupo.length, filaAtualizacoes.length)}/${filaAtualizacoes.length})...`);

      await Promise.all(
        grupo.map(async ({ atual, registro, linhaNum }) => {
          const novoModelo = new Equipamento({
            patrimonio: atual.patrimonio,
            numeroSerie: registro.numeroSerie || atual.numeroSerie,
            tipo: registro.tipo || atual.tipo,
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
                motivo: `Atualizado via importação (${arquivo.name})`,
                usuario_id: usuarioId,
              });
            }
          } catch (errUpd) {
            erros.push(`Linha ${linhaNum} (${atual.patrimonio}): ${errUpd.message}`);
          }
        })
      );
    }

    // 3. Gravar movimentações geradas em lotes de 200
    for (let i = 0; i < movimentacoesParaGravar.length; i += TAMANHO_LOTE) {
      const loteMov = movimentacoesParaGravar.slice(i, i + TAMANHO_LOTE);
      informar(`Registrando movimentações (${Math.min(i + loteMov.length, movimentacoesParaGravar.length)}/${movimentacoesParaGravar.length})...`);
      await equipamentoServico.registrarMovimentacoesEmLote(loteMov);
    }

    return {
      totalLido: linhasBrutas.length,
      criados,
      atualizados,
      ignorados,
      erros: erros.slice(0, 25),
    };
  }
}
