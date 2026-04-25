# VozPedido — Pedidos por voz no Telegram → Dashboard Kanban

Cliente manda um áudio no Telegram (ex.: _"quero meia mussarela meia calabresa
pra entregar na rua X"_) → o áudio é entendido pela IA do Google (Gemini, com
**tool calling**) → o pedido cai estruturado num **dashboard Kanban** estilo
Trello/Notion para o lojista, **sem o lojista digitar nada**.

Funciona pra:

- 🍕 **Lojinha / lanchonete**: pedidos por áudio viram cards no Kanban com itens,
  endereço e forma de pagamento separados.
- 🔧 **SOS Manutenção**: técnico/cliente relata um problema por voz e o card
  entra com prioridade alta na coluna "Novos".

## Stack

- **Backend (Python)**: FastAPI + WebSocket, `python-telegram-bot` (long
  polling), `google-genai` chamando `gemini-2.5-flash-lite` em modo de **tool
  calling** com a função `criar_pedido` (schema estruturado).
- **Frontend (React)**: Vite + TypeScript + Tailwind, Kanban + lista (Notion
  style), atualização ao vivo via WebSocket.
- **Storage**: in-memory (MVP). Trocar por SQLite/Postgres é trivial.

## Como roda

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # preencha TELEGRAM_BOT_TOKEN e GOOGLE_API_KEY
uvicorn app.main:app --reload --port 8000
```

A API sobe em `http://localhost:8000`. O bot do Telegram inicia automaticamente
(via `lifespan` do FastAPI) se `TELEGRAM_BOT_TOKEN` estiver setado.

Endpoints:

| método | rota                  | descrição                                    |
| ------ | --------------------- | -------------------------------------------- |
| GET    | `/api/health`         | status (telegram/gemini ativos?)             |
| GET    | `/api/tasks`          | lista todos os pedidos                       |
| PATCH  | `/api/tasks/{id}`     | atualiza status (`new`/`in_progress`/`ready`/`delivered`) |
| DELETE | `/api/tasks/{id}`     | apaga pedido                                 |
| POST   | `/api/simulate`       | simula um pedido a partir de texto (demo)    |
| WS     | `/ws`                 | snapshot + eventos `task_created/updated/deleted` |

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Abre em `http://localhost:5173`. Configure a API em `frontend/.env`
(`VITE_API_URL`).

### 3. Bot do Telegram

1. Crie um bot com [@BotFather](https://t.me/BotFather) e copie o token.
2. Coloque o token em `backend/.env` (`TELEGRAM_BOT_TOKEN=...`).
3. Pegue uma API key do Google AI Studio em
   [aistudio.google.com](https://aistudio.google.com/app/apikey) e coloque em
   `GOOGLE_API_KEY=...`.
4. Suba o backend, fale com o bot no Telegram e mande um áudio.

## Como funciona a "engrenagem"

```
[ Cliente ]                                                   [ Lojista ]
    │                                                              │
    │  áudio no Telegram                                           │
    ▼                                                              │
[ python-telegram-bot ] ──► download .ogg                          │
                              │                                    │
                              ▼                                    │
                   [ Gemini multimodal ]                           │
                   (tool call: criar_pedido)                       │
                              │                                    │
                              ▼                                    │
                       [ TaskStore ]  ──── WebSocket ───►  [ Dashboard React ]
                                                              (Kanban + lista)
```

A LLM **não é livre** — ela é forçada (`mode=ANY`) a chamar a função
`criar_pedido` com um schema rígido de itens, endereço, prioridade e categoria.
Isso evita alucinação de formato e garante que o card vai ser preenchido
corretamente.

## Demo sem Telegram

A página tem uma caixa _"Simular pedido"_: você digita o que o cliente diria e o
mesmo pipeline de tool calling do Gemini extrai o pedido e empurra pro Kanban
em tempo real (via WebSocket). Útil pra mostrar o fluxo sem depender do
Telegram.

## Estrutura

```
backend/
  app/
    main.py     # FastAPI + WS + lifespan que sobe o bot
    bot.py      # handlers do telegram (voz, áudio, texto)
    ai.py       # Gemini com tool/function calling
    store.py    # in-memory store + pub/sub p/ websocket
  requirements.txt
  .env.example
frontend/
  src/
    App.tsx
    components/
      Kanban.tsx
      TaskList.tsx
      Stats.tsx
      SimulateBox.tsx
    lib/api.ts
    types.ts
```

## Segurança

**Não comite tokens reais.** Use `.env` (já está no `.gitignore`).
