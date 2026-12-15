# PatrimônioTI — App Web (PWA) de Inventário de Equipamentos de TI

Aplicação Web responsiva (**PWA**) estruturada em **JavaScript modular orientado a classes (100% em português)**, hospedada diretamente no **GitHub Pages** (HTTPS gratuito, instantâneo e sem hibernação) com banco **PostgreSQL + Autenticação** no **Supabase**.

## Documentação do Projeto

- **Contexto, arquitetura e regras de negócio:** [docs/CONTEXTO.md](docs/CONTEXTO.md)
- **Progresso, checklist e backlog:** [docs/PROGRESSO.md](docs/PROGRESSO.md)
- **Guia de publicação (Supabase + GitHub Pages):** [docs/GUIA_PUBLICACAO_GITHUB_PAGES.md](docs/GUIA_PUBLICACAO_GITHUB_PAGES.md)
- **Esquema SQL do banco em português:** [banco/esquema_supabase.sql](banco/esquema_supabase.sql)

## Principais Funcionalidades

- Leitura pela câmera do celular de **código de barras 1D** (Code 128, Code 39, EAN-13, ITF, Codabar, UPC...) e **QR Code**, com troca de câmera, zoom, lanterna e leitura por foto.
- Verificação instantânea de equipamento com **Número de Série em destaque** e comparação automática por câmera.
- Cadastro, edição e botão rápido **Mover Local** com registro automático no **Histórico de Movimentações**.
- **Modo Conferência de Inventário** por sessão/setor com progresso ao vivo e exportação de relatório Excel.
- **Importação e exportação Excel (`.xlsx`) e CSV (`.csv`)** diretamente no navegador.
- Controle de acesso com perfis **Administrador** e **Operador** protegido por **RLS** no PostgreSQL.

## Pré-visualização Local

Execute `iniciar_preview_local.bat` ou rode no terminal:

```powershell
.\.venv\Scripts\python.exe -m http.server 8000
```

Abra: `http://localhost:8000`
