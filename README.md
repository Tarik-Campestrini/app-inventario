# PatrimônioTI — App Web (PWA) de Inventário de Equipamentos de TI

Sistema web responsivo (funciona no navegador do celular e pode ser adicionado à tela inicial como app, sem precisar da Apple App Store ou Google Play) para coleta, conferência e controle de equipamentos de informática com leitor de código de barras pela câmera.

## Recursos

- **Leitura de código de barras pela câmera do celular** (Code 128, Code 39, EAN-13, EAN-8, UPC, ITF, Codabar, QR Code), com suporte a lanterna, leitura por foto e digitação manual.
- **Verificação rápida de número de série**: ao ler o código de barras do patrimônio, o sistema exibe o equipamento e destaca o **Número de Série** em fonte grande — incluindo botão para escanear o código de barras do serial do fabricante e comparar automaticamente.
- **Cadastro e edição**: se o código lido ainda não existir, o sistema oferece cadastro imediato já preenchido com o patrimônio.
- **Histórico de movimentações**: sempre que um equipamento muda de local ou responsável (pelo botão rápido *Mover Local*, pela edição ou por importação), a movimentação fica registrada com data/hora, local anterior → novo, motivo e usuário.
- **Modo Conferência de Inventário**: crie sessões de auditoria (da empresa toda ou por setor), escaneie os itens continuamente e acompanhe progresso, itens pendentes, conferidos e divergentes — com exportação do relatório para Excel.
- **Importação e exportação de planilhas**: exporte para Excel (`.xlsx` com aba de Equipamentos e aba de Movimentações) ou CSV (`.csv`), baixe a planilha modelo e importe cadastros em lote.
- **Login e usuários**: controle de acesso com perfis `Administrador` e `Operador`.

---

## Como executar localmente

### 1. Para usar com a câmera do celular no mesmo Wi-Fi (Recomendado — HTTPS)

Clique duas vezes em `iniciar_https.bat` ou execute no terminal:

```powershell
.\.venv\Scripts\python.exe run.py --https --port 8443
```

O terminal exibirá o endereço da rede local, por exemplo:
`https://192.168.1.50:8443`

> **Importante sobre a câmera no celular:** navegadores móveis exigem HTTPS para liberar a câmera. Como o certificado local é autoassinado, na primeira vez o navegador mostrará um aviso de segurança — toque em **Avançado → Continuar para o site** e autorize o uso da câmera.

### 2. Para testar apenas no computador (HTTP)

Clique duas vezes em `iniciar_local.bat` ou execute:

```powershell
.\.venv\Scripts\python.exe run.py --port 8000
```

Acesse: `http://localhost:8000`

### 3. Primeiro acesso

- **Usuário:** `admin`
- **Senha:** `admin123`

Altere a senha na aba **Conta** após o primeiro login e crie logins individuais para os demais operadores.

---

## Instalar como aplicativo no celular (PWA)

- **Android (Chrome):** abra o endereço no Chrome → menu `⋮` → **Adicionar à tela inicial** / **Instalar app**.
- **iPhone (Safari):** abra o endereço no Safari → botão **Compartilhar** → **Adicionar à Tela de Início**.

---

## Como subir na nuvem depois (com HTTPS automático)

O projeto já inclui `Dockerfile` e suporte à variável `DATABASE_URL` (PostgreSQL). Em plataformas como **Render**, **Railway** ou **Fly.io**:

1. Suba o repositório para o GitHub.
2. Crie um serviço Web usando o `Dockerfile` incluído.
3. Configure um banco **PostgreSQL** gerenciado e defina as variáveis de ambiente:
   - `DATABASE_URL` (fornecida pelo provedor)
   - `SECRET_KEY` (uma senha longa aleatória)
4. A plataforma fornecerá automaticamente um domínio `https://...` válido para todos os celulares da equipe sem nenhum aviso de certificado!
