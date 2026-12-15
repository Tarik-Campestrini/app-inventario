# Progresso do Projeto — PatrimônioTI

Última atualização: **15/12/2026**

---

## Concluído

### Fase 1 — Protótipo e Validação em Celular (Arquivada)
- [x] Validação do fluxo completo em celular real (leitura de patrimônio, conferência de número de série, cadastro, movimentação e conferência).
- [x] Evolução do leitor de câmera para motor duplo (**BarcodeDetector nativo + ZXing-C++ WASM**) lendo códigos de barras 1D e QR Codes, com zoom, lanterna, troca de câmera e leitura por foto.
- [x] Correção do `z-index` do modal da câmera para abrir sempre acima da tela de cadastro/edição sem travar o navegador.

### Fase 2 — Profissionalização e Migração para GitHub Pages + Supabase
- [x] Decisão arquitetural: migração do Render (hibernação no plano grátis) para **GitHub Pages** (sempre no ar, HTTPS gratuito) + **Supabase** (PostgreSQL + Auth + RLS).
- [x] Criação da documentação viva: `docs/CONTEXTO.md`, `docs/PROGRESSO.md` e `docs/GUIA_PUBLICACAO_GITHUB_PAGES.md`.
- [x] Modelagem e criação do esquema SQL 100% em português (`banco/esquema_supabase.sql`) com tabelas `usuarios`, `equipamentos`, `movimentacoes`, `sessoes_conferencia` e `itens_conferencia`, índices, triggers e políticas RLS.
- [x] Separação modular do código em pastas e classes em português (`js/nucleo/`, `js/modelos/`, `js/servicos/`, `js/componentes/`, `js/telas/` e `estilos/`).
- [x] Implementação de importação e exportação Excel (`.xlsx`) e CSV (`.csv`) diretamente no navegador via SheetJS (`PlanilhaServico`).
- [x] **Padrão oficial GLPI (ida e volta)**: campos nativos `nome` (Hostname), `entidade`, `rede` e status reais do GLPI (`Em Uso`, `Validar`, `Estoque`, `Defeito`, `Baixado`), leitor CSV UTF-8 nativo para `Número de inventário`, busca multi-etiqueta (encontra `"SDR 002077 SGRI 016669"` bipando `002077` ou `SGRI016669`) e botão **Baixar CSV Padrão GLPI (.csv)** com as 12 colunas exatas prontas para reimportação no GLPI.
- [x] **Regras avançadas para planilhas reais de TI + etiquetas SDR/SGRI**: desmembramento automático de CPU + Monitor 1 + Monitor 2 na mesma linha, combinação automática de `Patrimonio + Numero` (`SDR005839`), geração opcional de código provisório (`SEM-PAT-<Serial>`) para itens sem patrimônio, uso do nome da aba como `Tipo`, descarte automático da aba `Contagem` e abas vazias, e busca inteligente na câmera para etiquetas antigas só numéricas (`003648` → `SDR003648`) e etiquetas novas com prefixo (`SGRI002233`).
- [x] **Assistente Inteligente de Importação de Planilhas** (`AssistenteImportacao` + `PlanilhaServico`): detecção automática de aba e linha do cabeçalho, mapeamento visual de colunas, limpeza automática (espaços, `.0`, status, extração de Tipo/Marca de descrições, mesclagem de duplicados, colunas extras em Observações), prévia antes de gravar e botão para baixar a planilha limpa.
- [x] Otimização de escala para bases grandes (2.000+ equipamentos): RPCs SQL (`obter_resumo_painel`, `resumo_sessoes_conferencia`), paginação real (50 por página) com busca no PostgreSQL, exportação multipágina sem limite de 1.000 linhas e importação em lotes de 200.
- [x] Auditoria de segurança: validação de `.gitignore`/histórico Git (0 segredos vazados) e blindagem do trigger de cadastro contra escalonamento de privilégio (novos cadastros via API nascem inativos até aprovação do Admin).
- [x] Configuração de workflow automático do GitHub Pages (`.github/workflows/deploy-pages.yml`).

---

## Em Andamento / Próxima Ação do Usuário

- [x] Criar projeto gratuito no **Supabase** e executar o script `banco/esquema_supabase.sql` no SQL Editor.
- [x] Preencher `url` e `chaveAnon` (Publishable key) em `js/nucleo/configuracao.js`.
- [ ] Ativar o **GitHub Pages** nas configurações do repositório `Tarik-Campestrini/app-inventario`.
- [ ] Criar a conta inicial de **Administrador** no primeiro acesso e validar todos os fluxos pelo celular no link `https://tarik-campestrini.github.io/app-inventario/`.

---

## Backlog (Próximas Evoluções Sugeridas)

- [ ] **Campos extras no cadastro**: centro de custo, número da nota fiscal, data de aquisição, garantia e valor estimado.
- [ ] **Foto do equipamento**: anexo de foto tirada na hora via Supabase Storage (útil para evidenciar avarias ou etiquetas).
- [ ] **Impressão de etiquetas de código de barras**: gerar etiquetas Code 128 em PDF/impressão térmica direto pelo navegador para equipamentos sem patrimônio.
- [ ] **Modo offline avançado**: fila local (IndexedDB) para bipar equipamentos em locais sem sinal de internet e sincronizar quando a conexão voltar.
- [ ] **Relatórios gerenciais / gráficos**: painel visual por setor, tipo de equipamento, equipamentos em manutenção e taxa de conferência.

---

## Histórico de Versões

- **v2.0.0 (15/12/2026)**: Reestruturação completa em arquitetura escalável (ES Modules orientados a classes, 100% em português), banco PostgreSQL no Supabase com RLS, Excel/CSV no cliente e publicação pronta para GitHub Pages.
- **v1.1.0 (14/12/2026)**: Motor de leitura duplo (BarcodeDetector + ZXing-C++ WASM) para códigos de barras 1D + QR Code e correção de empilhamento do modal da câmera.
- **v1.0.0 (14/12/2026)**: Versão inicial validada em FastAPI + SQLite/Neon + PWA.
