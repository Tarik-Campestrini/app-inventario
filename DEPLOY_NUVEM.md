# Guia de Deploy Gratuito na Nuvem (Render + Neon PostgreSQL)

Com este passo a passo você coloca o **PatrimônioTI** no ar gratuitamente com **HTTPS válido** (a câmera do celular funciona direto no 4G/5G ou Wi-Fi, sem aviso de certificado).

---

## Passo 1 — Criar o banco de dados gratuito (Neon)

1. Acesse [https://neon.tech](https://neon.tech) e crie uma conta gratuita (pode entrar com GitHub ou Google, sem cartão de crédito).
2. Clique em **New Project** (ex.: nome `patrimonio-ti`, região `US East` ou `São Paulo` se disponível).
3. Na tela inicial do projeto, clique em **Connect** e copie a **Connection String** (começa com `postgresql://...`).
   - Guarde esse link — ele será a variável `DATABASE_URL` no Passo 3.

> Alternativa: você também pode usar um banco PostgreSQL gratuito no [Supabase](https://supabase.com) (em *Project Settings → Database → Connection string → URI*).

---

## Passo 2 — Subir o projeto para o GitHub

1. Acesse [https://github.com](https://github.com) e crie um novo repositório (pode ser **Private** / Privado, ex.: `app-inventario`).
2. Se você não tiver o Git instalado no PC, dá para subir direto pelo navegador:
   - Dentro do repositório vazio no GitHub, clique em **uploading an existing file**.
   - Arraste **apenas** estes arquivos e pastas do projeto (NÃO suba `.venv`, `data`, nem `certs`):
     - pasta `app/`
     - pasta `static/`
     - `Dockerfile`
     - `render.yaml`
     - `requirements.txt`
     - `run.py`
     - `.gitignore`
     - `README.md`
   - Clique em **Commit changes**.

*(Se tiver Git instalado, basta rodar `git init`, `git add .`, `git commit -m "Inicial"` e fazer `git push` — o `.gitignore` já exclui `.venv`, `data/` e `certs/` automaticamente.)*

---

## Passo 3 — Publicar grátis no Render

1. Acesse [https://render.com](https://render.com) e faça login com sua conta do **GitHub**.
2. Clique em **New +** → **Blueprint** (ou **Web Service**).
3. Selecione o repositório `app-inventario`.
4. Como o projeto já tem o arquivo `render.yaml`, o Render já preenche tudo automaticamente (`Docker`, plano `Free`, `SECRET_KEY` gerada automaticamente).
5. Quando pedir a variável **`DATABASE_URL`**, cole a Connection String que você copiou do **Neon** no Passo 1.
   - Opcional: aproveite e já troque `DEFAULT_ADMIN_PASS` para uma senha forte antes do primeiro deploy.
6. Clique em **Apply / Create Web Service** e aguarde cerca de 2 a 4 minutos.

---

## Passo 4 — Acessar no celular e instalar como App

1. Assim que o status ficar **Live**, o Render exibirá o seu endereço, por exemplo:
   `https://patrimonio-ti.onrender.com`
2. Abra esse link no navegador do celular (Chrome no Android ou Safari no iPhone).
3. Faça login com `admin` e a senha configurada.
4. Para instalar o ícone na tela inicial do celular:
   - **Android (Chrome):** menu `⋮` → **Instalar aplicativo** / **Adicionar à tela inicial**.
   - **iPhone (Safari):** botão **Compartilhar** → **Adicionar à Tela de Início**.

> **Observação do plano gratuito do Render:** se ninguém usar o sistema por 15 minutos, o servidor entra em repouso e leva cerca de 30–50 segundos para responder no primeiro acesso seguinte. Depois disso funciona instantaneamente, e todos os dados continuam salvos com segurança no banco PostgreSQL do Neon.
