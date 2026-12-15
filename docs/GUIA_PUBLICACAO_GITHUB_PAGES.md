# Guia de Publicação — GitHub Pages + Supabase (100% Gratuito e Sem Hibernação)

Com esta arquitetura o **PatrimônioTI** roda direto no **GitHub Pages** (HTTPS válido e instantâneo 24h/dia) conectado ao banco **PostgreSQL + Autenticação** do **Supabase**.

---

## Passo 1 — Criar o banco no Supabase (3 minutos)

1. Acesse [https://supabase.com](https://supabase.com) e entre com sua conta do **GitHub** (plano gratuito, sem cartão).
2. Clique em **New project**:
   - **Name:** `patrimonio-ti`
   - **Database Password:** escolha uma senha forte e guarde.
   - **Region:** escolha **South America (São Paulo)** (`sa-east-1`) para ficar super rápido no Brasil!
3. Aguarde ~2 minutos o projeto ficar pronto.
4. No menu esquerdo, clique em **SQL Editor** → **New query**.
5. Abra o arquivo `banco/esquema_supabase.sql` deste projeto, copie todo o conteúdo, cole no SQL Editor do Supabase e clique em **Run** (botão verde).
   - Deve aparecer **Success. No rows returned**.
6. Desative a confirmação obrigatória de e-mail (opcional, muito recomendado para equipes internas criarem operadores instantaneamente):
   - No menu esquerdo do Supabase: **Authentication** → **Providers** → **Email**.
   - Desmarque **Confirm email** e clique em **Save**.

---

## Passo 2 — Copiar a URL e a Chave Pública (Anon Key) do Supabase

1. No menu esquerdo do Supabase, clique em **Project Settings** (ícone de engrenagem) → **API** (ou **Data API** / **API Keys**).
2. Copie dois valores:
   - **Project URL** (ex.: `https://abcdefghijkl.supabase.co`)
   - **anon / public key** (chave pública segura protegida pelas regras RLS do banco)
3. Abra o arquivo `js/nucleo/configuracao.js` e preencha:
   ```js
   export const CONFIGURACAO_SUPABASE = {
     url: "https://SEU-PROJETO.supabase.co",
     chaveAnon: "SUA-CHAVE-ANON-AQUI",
   };
   ```
4. Envie essa alteração para o GitHub (`git add .`, `git commit`, `git push`) — ou peça para mim preencher e fazer o push!

> **Dica:** mesmo antes de gravar no código, o app exibe uma tela de configuração no primeiro acesso onde você pode colar a URL e a chave para testar imediatamente no seu navegador.

---

## Passo 3 — Ativar o GitHub Pages (1 minuto)

1. Acesse seu repositório no GitHub: `https://github.com/Tarik-Campestrini/app-inventario`.
2. Clique na aba **Settings** (Configurações).
3. No menu esquerdo, clique em **Pages**.
4. Em **Build and deployment → Source**, selecione **GitHub Actions** (o projeto já inclui o arquivo `.github/workflows/deploy-pages.yml`) — ou selecione **Deploy from a branch** → branch `main` → pasta `/ (root)` → **Save**.
5. Em cerca de 1 minuto o GitHub publicará seu site com HTTPS válido em:
   **`https://tarik-campestrini.github.io/app-inventario/`**

---

## Passo 4 — Criar o primeiro Administrador

1. Abra `https://tarik-campestrini.github.io/app-inventario/` no celular ou computador.
2. Na tela de login, clique em **Criar primeiro acesso (Administrador)** e informe seu nome, e-mail e senha.
3. O banco PostgreSQL promove **automaticamente o primeiro usuário cadastrado para Administrador (`admin`)**.
4. A partir daí, novos usuários (Operadores ou Administradores) são cadastrados diretamente na aba **Conta → Gerenciar Usuários**.

---

## Como testar localmente no seu computador

Na pasta do projeto, execute o servidor estático embutido do Python:

```powershell
python -m http.server 8000
```
*(ou usando o Python do ambiente virtual: `.\.venv\Scripts\python.exe -m http.server 8000`)*

Depois abra: `http://localhost:8000`
