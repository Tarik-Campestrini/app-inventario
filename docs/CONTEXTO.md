# Contexto do Projeto — PatrimônioTI

## 1. Objetivo do Produto
Aplicação Web progressiva (**PWA**, mobile-first) para **coleta, conferência e controle de patrimônio de equipamentos de informática**, acessada diretamente pelo navegador do celular sem necessidade de publicação na Apple App Store ou Google Play Store.

### Fluxos principais exigidos
1. **Leitura pela câmera do celular** de códigos de barras 1D (Code 128, Code 39, Code 93, EAN-13, EAN-8, ITF, UPC, Codabar) e códigos 2D (QR Code, DataMatrix, PDF417).
2. **Verificação rápida de patrimônio e número de série**: ao ler o código de barras do patrimônio, exibir os dados do equipamento destacando o **Número de Série** em fonte grande e permitir escanear o código do número de série para comparação automática.
3. **Cadastro e edição**: cadastrar equipamentos não encontrados já preenchendo o patrimônio lido; editar informações e mover equipamentos de local/responsável.
4. **Histórico de movimentações**: registrar automaticamente toda mudança de localização ou responsável (quem moveu, de onde para onde, motivo e data/hora).
5. **Modo Conferência de Inventário**: criar sessões de conferência (geral ou por setor), bipar equipamentos continuamente, marcar como **OK** ou **Divergente**, acompanhar pendências em tempo real e exportar relatório em Excel.
6. **Planilhas Excel/CSV**: exportar base completa (`.xlsx` com abas de Equipamentos e Movimentações, e `.csv`), baixar planilha modelo e importar lotes (`.xlsx`/`.csv`).
7. **Multi-Regional (Multi-Tenant) e Controle de Acesso**: isolamento total de dados por regional (`Capital ERs`, `ERG Bauru`, `ERG Registro`, `ERG Ribeirão Preto`, `ERG São José do Rio Preto` e novas regionais cadastráveis), escolha de regional no login com validação no banco (RLS), perfis `super_admin` (Super Admin — todas as regionais), `admin` (Admin Regional) e `operador` (Operador Regional), além de um **Painel Admin** dedicado.

---

## 2. Arquitetura e Tecnologias

- **Frontend (Hospedado no GitHub Pages):**
  - HTML5 + CSS3 modular (`estilos/`) + JavaScript moderno em **ES Modules** (`type="module"`) orientado a classes (`js/`), sem etapa de build obrigatória.
  - Caminhos 100% relativos (`./...`) para funcionar tanto em subdiretório do GitHub Pages (`https://<usuario>.github.io/<repo>/`) quanto em servidor local.
  - **PWA** (`manifest.json` + `sw.js`) instalável na tela inicial do Android e iPhone.
  - **Leitor de Código de Barras + QR** (`js/componentes/LeitorCamera.js`): motor duplo combinando `BarcodeDetector` nativo do navegador + **ZXing-C++ WebAssembly** (`vendor/zxing-reader.js` + `vendor/zxing_reader.wasm`), com troca de lente, zoom, lanterna e leitura por foto.
  - **Planilhas Excel/CSV** (`js/servicos/PlanilhaServico.js`): processamento local no navegador com **SheetJS** (`vendor/xlsx.full.min.js`).
- **Backend / Banco de Dados (Supabase — PostgreSQL + Auth):**
  - Banco relacional **PostgreSQL** gerenciado no Supabase (plano gratuito, sem hibernação imediata de servidor HTTP).
  - Autenticação via **Supabase Auth** integrada à tabela `public.usuarios` por trigger automático.
  - Segurança em nível de linha (**Row Level Security — RLS**) com isolamento **Multi-Regional**: cada usuário comum (`operador` ou `admin`) acessa apenas os registros da própria `regional_id`, enquanto o `super_admin` alterna livremente entre todas as regionais e gerencia regionais/usuários globalmente.

---

## 3. Estrutura de Pastas

```text
app_inventario/
├── index.html                          # Entrada principal da aplicação PWA
├── manifest.json                       # Manifesto PWA
├── sw.js                               # Service Worker (cache offline)
├── banco/
│   └── esquema_supabase.sql            # Script SQL completo (tabelas, índices, triggers e RLS)
├── docs/
│   ├── CONTEXTO.md                     # Este documento de contexto e arquitetura
│   ├── PROGRESSO.md                    # Controle vivo do que foi feito e próximos passos
│   └── GUIA_PUBLICACAO_GITHUB_PAGES.md # Passo a passo para configurar Supabase e GitHub Pages
├── estilos/
│   ├── variaveis.css                   # Tokens de cor, tipografia e espaçamento
│   ├── layout.css                      # Estrutura responsiva, barra superior e navegação inferior
│   ├── componentes.css                 # Cartões, formulários, botões, badges, modais e timeline
│   └── leitor_camera.css               # Mira, laser, zoom e modal de câmera (z-index superior)
├── imagens/
│   └── icone.svg                       # Ícone vetorial da aplicação
├── js/
│   ├── principal.js                    # Classe AplicacaoInventario (orquestrador principal)
│   ├── nucleo/
│   │   ├── configuracao.js             # URL e Chave Pública (Anon Key) do Supabase
│   │   ├── cliente_supabase.js         # Fábrica de clientes Supabase (principal e auxiliar)
│   │   ├── estado.js                   # Classe GerenciadorEstado (estado global da sessão)
│   │   └── utilitarios.js              # Helpers PT-BR (datas, escape HTML, toasts, som/vibração)
│   ├── modelos/                        # Classes de domínio mapeando o banco em português
│   │   ├── Regional.js
│   │   ├── Usuario.js
│   │   ├── Equipamento.js
│   │   ├── Movimentacao.js
│   │   ├── SessaoConferencia.js
│   │   └── ItemConferencia.js
│   ├── servicos/                       # Regras de negócio e comunicação com Supabase
│   │   ├── AutenticacaoServico.js
│   │   ├── RegionalServico.js
│   │   ├── UsuarioServico.js
│   │   ├── EquipamentoServico.js
│   │   ├── MovimentacaoServico.js
│   │   ├── ConferenciaServico.js
│   │   └── PlanilhaServico.js
│   ├── componentes/
│   │   ├── AssistenteImportacao.js     # Assistente inteligente de limpeza e mapeamento de planilhas
│   │   ├── LeitorCamera.js             # Classe LeitorCamera (1D + QR Code)
│   │   └── GerenciadorModais.js        # Controle unificado de modais
│   └── telas/                          # 1 classe controladora por tela
│       ├── TelaLogin.js
│       ├── TelaVerificacao.js
│       ├── TelaEquipamentos.js
│       ├── TelaConferencia.js
│       ├── TelaMovimentacoes.js
│       ├── TelaAdmin.js                # Painel Admin dedicado (Visão Geral, Regionais, Usuários e Manutenção)
│       └── TelaContaUsuarios.js
└── vendor/                             # Dependências locais (sem depender de CDN externo)
    ├── supabase.min.js
    ├── xlsx.full.min.js
    ├── zxing-reader.js
    └── zxing_reader.wasm
```

---

## 4. Modelo de Dados (100% em Português)

| Tabela PostgreSQL | Classe JS | Finalidade |
| :--- | :--- | :--- |
| `regionais` | `Regional` | Cadastro de unidades/regionais isoladas (`nome`, `codigo`, `entidade_glpi`, `ativa`). |
| `usuarios` | `Usuario` | Perfis de acesso ligados ao `auth.users` (`super_admin`, `admin` ou `operador`), `regional_id`, nome completo e status ativo. |
| `equipamentos` | `Equipamento` | Cadastro principal de ativos de TI isolado por `regional_id` (unicidade `(regional_id, lower(patrimonio))`, 12 campos padrão GLPI incluindo `conectividade_ip`, dados da última conferência). |
| `movimentacoes` | `Movimentacao` | Histórico por `regional_id` de transferências de `localizacao` e/ou `responsavel` com motivo, usuário responsável e data/hora. |
| `sessoes_conferencia` | `SessaoConferencia` | Campanhas/sessões de inventário isoladas por `regional_id` (toda a regional ou filtradas por `local_filtro`). |
| `itens_conferencia` | `ItemConferencia` | Registros individuais de conferência (`ok` ou `divergente`), vinculados à `regional_id`, série física lida, local encontrado e observação. |

---

## 5. Regras de Negócio e Convenções

- **Nomenclatura 100% em português**: tabelas, colunas, classes, arquivos e funções seguem termos de domínio em português claro.
- **Primeiro Super Admin automático**: no banco Supabase, o primeiro usuário criado recebe automaticamente `perfil = 'super_admin'`. Novos usuários criados pelo Painel Admin podem ser `operador`, `admin` (Admin Regional) ou `super_admin` (apenas criado/promovido por outro Super Admin).
- **Isolamento Multi-Regional (RLS + Trigger)**: um `Admin Regional` só enxerga e gerencia usuários, equipamentos e conferências da própria regional, e um trigger no PostgreSQL impede que promova usuários para `super_admin` ou transfira contas entre regionais.
- **Movimentação automática**: toda edição em `equipamentos` que alterar `localizacao` ou `responsavel` (seja pelo botão rápido *Mover Local*, pelo formulário de edição ou por importação de planilha) registra automaticamente um evento em `movimentacoes`.
- **Segurança da câmera**: o modal da câmera (`#modal-scanner`) fica no fim do DOM com `z-index: 200` (acima de todos os outros modais), garantindo abertura limpa mesmo quando chamado dentro do cadastro ou de divergência.
