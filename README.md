# rag-mcp — база знаний rag-chat как инструмент для MCP-клиентов

MCP-сервер (Model Context Protocol), который превращает проиндексированные документы [rag-chat](https://github.com/Hakkee94/rag-chat) в инструмент для любого MCP-клиента: Claude Desktop, ZCode, Cursor и других. Клиент вызывает инструмент `search_knowledge_base`, сервер делает векторный поиск по индексу и возвращает ближайшие по смыслу фрагменты с именами документов и процентом схожести.

Генерацией ответа занимается сам клиент-LLM — сервер даёт ему только поиск. Это стандартный паттерн MCP: узкие инструменты вместо монолитного «чата».

## Инструменты

| Инструмент | Что делает |
|---|---|
| `search_knowledge_base` | Семантический поиск: `{query, limit}` → нумерованные фрагменты `[1] Отчёт (схожесть 87%)` |
| `list_documents` | Список проиндексированных документов и число фрагментов |

## Подготовка базы знаний

Индекс создаётся проектом [rag-chat](https://github.com/Hakkee94/rag-chat): запустите его локально, нажмите «Загрузить примеры» или загрузите свои документы — индекс появится в файле `.rag-data/index.json`.

## Запуск

Нужен Node.js 22+ и запущенный Ollama с моделью эмбеддингов (`ollama pull nomic-embed-text`).

```bash
npm install && npm run build

KB_INDEX_PATH=/путь/к/rag-chat/.rag-data/index.json \
EMBED_MODEL=nomic-embed-text \
node build/index.js
```

## Подключение к MCP-клиенту

ZCode (`~/.zcode/setting.json` → mcpServers):

```json
{
  "mcpServers": {
    "rag-mcp": {
      "command": "node",
      "args": ["C:/путь/к/rag-mcp/build/index.js"],
      "env": {
        "KB_INDEX_PATH": "C:/путь/к/rag-chat/.rag-data/index.json",
        "EMBED_MODEL": "nomic-embed-text"
      }
    }
  }
}
```

Claude Desktop (`claude_desktop_config.json`) — аналогично, блок `mcpServers`.

## Переменные окружения

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `KB_INDEX_PATH` | `.rag-data/index.json` | Путь к индексу rag-chat |
| `EMBED_BASE` | `http://127.0.0.1:11434/v1` | Базовый адрес OpenAI-совместимого API эмбеддингов |
| `EMBED_MODEL` | — (обязательна) | Модель эмбеддингов |
| `EMBED_API_KEY` | пусто | Ключ API (локальному Ollama не нужен) |

## Как устроено

- `src/core/search.ts` — косинусная близость, top-K, форматирование результатов для модели
- `src/core/load.ts` — валидация индекса из JSON: битые записи и «висячие» чанки отбрасываются
- `src/core/embed.ts` — эмбеддинг вопроса через OpenAI-совместимый API
- `src/index.ts` — bootstrap MCP-сервера (stdio) и регистрация инструментов

Проект разрабатывается итерациями с зелёным CI (тесты, линтер, типы, сборка) — код пишет AI-агент, автор направляет и проверяет.

## Экосистема проектов

Четыре связанных проекта одного портфолио:

| Проект | Роль |
|---|---|
| [rag-chat](https://github.com/Hakkee94/rag-chat) | RAG-чат: полный конвейер и веб-интерфейс |
| [rag-mcp](https://github.com/Hakkee94/rag-mcp) | База знаний как MCP-инструмент для Claude/ZCode |
| [rag-agent](https://github.com/Hakkee94/rag-agent) | Python-агент с вызовом инструментов (FastAPI) |
| [telegram-chat](https://github.com/Hakkee94/telegram-chat) | Telegram-клиент с AI-резюме переписки |
