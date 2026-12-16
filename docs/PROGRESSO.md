# Progresso do Projeto — PatrimônioTI

Última atualização: **16/12/2026**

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

### Fase 3 — Multi-Regional (Multi-Tenant) e Painel Administrativo
- [x] **Banco de Dados Multi-Regional (`banco/esquema_supabase.sql`)**: criação da tabela `public.regionais` com seed das 5 regionais (`Capital ERs`, `ERG Bauru`, `ERG Registro`, `ERG Ribeirão Preto`, `ERG São José do Rio Preto`), migração segura dos dados existentes para `ERG Registro`, promoção do administrador inicial para `super_admin`, unicidade de patrimônio por regional `(regional_id, lower(patrimonio))`, RLS estrito por `regional_id`, trigger anti-escalonamento de privilégios e RPCs multi-regionais (`listar_regionais_ativas`, `obter_resumo_painel`, `resumo_sessoes_conferencia`, `obter_resumo_admin_regionais`).
- [x] **Login com seleção de Regional**: seletor de regional na tela de login com validação de permissão por usuário; `Super Admin` entra em qualquer regional e pode alternar instantaneamente pelo seletor no topo.
- [x] **Painel Admin dedicado (`TelaAdmin.js`)**: nova aba separada de `Conta`, com 4 sub-abas — **Visão Geral** (métricas por regional + botão *Abrir Regional*), **Regionais** (Super Admin cria/edita/desativa regionais e define entidade GLPI), **Usuários** (criação/edição com vínculo de regional e perfis `Operador`, `Admin Regional` e `Super Admin`) e **Manutenção** (limpeza controlada por categoria e regional com confirmação pelo nome exato da regional).
- [x] **Padrão visual GLPI completo**: ficha de equipamento separada exatamente nas 12 informações do GLPI (incluindo `Conectividade - IP`), exportação filtrada por tipo/local e remoção do flash da tela de login ao recarregar a página.

- [x] **Auditoria de Segurança Multi-Regional (v3.0.1)**: zero segredos/senhas vazados no código ou histórico Git; `REVOKE ALL FROM PUBLIC, anon` em todas as funções internas; correção de isolamento na política `usuarios_edicao_admin` (novos cadastros inativos nascem com `regional_id = null`, impedindo captura de operadores desativados de outra regional); triggers de integridade cross-tenant (`trg_validar_regional_movimentacao` e `trg_validar_regional_item_conferencia`); e reforço contra PostgREST filter injection em `EquipamentoServico.js`.
- [x] **Polimento de UI & Conferências por Tipo (v3.1.0)**: remoção de scroll horizontal em celular/desktop, redesign completo dos cards de equipamentos com grade estruturada e botões com ícones (`Verificar`, `Mover`, `Editar`), exclusão de sessões de conferência (Admin), limpeza automática de inputs após bipagem, vínculo automático de conferências abertas e filtro por **Tipo de Equipamento** (`Todos`, `Computadores`, `Monitor`, etc.) na criação e cálculo das sessões de conferência (`tipo_filtro`).

---

## Em Andamento / Próxima Ação do Usuário

- [x] Criar projeto gratuito no **Supabase**, configurar `js/nucleo/configuracao.js` e publicar no **GitHub Pages** (`https://tarik-campestrini.github.io/app-inventario/`).
- [ ] Executar o script atualizado `banco/esquema_supabase.sql` no **SQL Editor** do Supabase (migração automática sem perda de dados: preserva todos os itens atuais em `ERG Registro` e promove o administrador atual a `Super Admin`).
- [ ] Validar no aplicativo a seleção de Regional no login, o seletor de Regionais no topo e o novo **Painel Admin**.

---

## Backlog (Próximas Evoluções Sugeridas)

- [ ] **Campos extras no cadastro**: centro de custo, número da nota fiscal, data de aquisição, garantia e valor estimado.
- [ ] **Foto do equipamento**: anexo de foto tirada na hora via Supabase Storage (útil para evidenciar avarias ou etiquetas).
- [ ] **Impressão de etiquetas de código de barras**: gerar etiquetas Code 128 em PDF/impressão térmica direto pelo navegador para equipamentos sem patrimônio.
- [ ] **Modo offline avançado**: fila local (IndexedDB) para bipar equipamentos em locais sem sinal de internet e sincronizar quando a conexão voltar.
- [ ] **Relatórios gerenciais / gráficos**: painel visual por setor, tipo de equipamento, equipamentos em manutenção e taxa de conferência.

---

## Histórico de Versões

- **v3.0.0 (15/12/2026)**: Arquitetura Multi-Regional (Multi-Tenant) com isolamento por RLS, escolha de regional no login, perfil `Super Admin`, seletor de regional no topo e **Painel Admin** dedicado (Visão Geral, Regionais, Usuários e Manutenção).
- **v2.0.0 (15/12/2026)**: Reestruturação completa em arquitetura escalável (ES Modules orientados a classes, 100% em português), banco PostgreSQL no Supabase com RLS, Excel/CSV no cliente e publicação pronta para GitHub Pages.
- **v1.1.0 (14/12/2026)**: Motor de leitura duplo (BarcodeDetector + ZXing-C++ WASM) para códigos de barras 1D + QR Code e correção de empilhamento do modal da câmera.
- **v1.0.0 (14/12/2026)**: Versão inicial validada em FastAPI + SQLite/Neon + PWA.
