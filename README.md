# rag-mcp — база знаний rag-chat как инструмент для MCP-клиентов

MCP-сервер (Model Context Protocol), который отдаёт проиндексированные документы [rag-chat](https://github.com/Hakkee94/rag-chat) в любой MCP-клиент: Claude Desktop, Cursor и другие. Клиент вызывает инструмент `search_knowledge_base`, сервер делает векторный поиск по индексу и возвращает ближайшие по смыслу фрагменты с именами документов и процентом схожести.

Сервер только ищет. Ответ генерирует сама модель в клиенте.

## Инструменты

| Инструмент | Что делает |
|---|---|
| `search_knowledge_base` | Семантический поиск: `{query, limit}` → нумерованные фрагменты вида `[1] Отчёт (схожесть 87%)` |
| `list_documents` | Список проиндексированных документов и число фрагментов |

## Технологии

- TypeScript;
- Node.js 22+;
- @modelcontextprotocol/sdk;
- Ollama или другой OpenAI-совместимый API для эмбеддингов.

## Подготовка базы знаний

Индекс создаёт проект [rag-chat](https://github.com/Hakkee94/rag-chat): запустите его, нажмите «Загрузить примеры» или загрузите свои документы — индекс появится в файле `.rag-data/index.json`.

## Запуск

Нужны Node.js 22+ и запущенный Ollama с моделью эмбеддингов:

```bash
ollama pull nomic-embed-text
npm install && npm run build

KB_INDEX_PATH=/путь/к/rag-chat/.rag-data/index.json \
EMBED_MODEL=nomic-embed-text \
node build/index.js
```

## Подключение к MCP-клиенту

Claude Desktop — файл `claude_desktop_config.json`, Cursor — `~/.cursor/mcp.json`. В любом клиенте это блок `mcpServers`:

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

## Переменные окружения

| Переменная | По умолчанию | Что делает |
|---|---|---|
| `KB_INDEX_PATH` | `.rag-data/index.json` | Путь к индексу rag-chat |
| `EMBED_BASE` | `http://127.0.0.1:11434/v1` | Адрес OpenAI-совместимого API эмбеддингов |
| `EMBED_MODEL` | — (обязательная) | Модель эмбеддингов |
| `EMBED_API_KEY` | пусто | Ключ API, локальному Ollama не нужен |

## Как устроен проект

- `src/core/search.ts` — косинусная близость, top-K, форматирование результатов для модели.
- `src/core/load.ts` — загрузка и проверка индекса из JSON: битые записи и «висячие» чанки отбрасываются.
- `src/core/embed.ts` — эмбеддинг вопроса через OpenAI-совместимый API.
- `src/index.ts` — запуск MCP-сервера (stdio) и регистрация инструментов.
- `tests/` — 13 тестов.

## Проверка проекта

Запустить тесты:

```bash
npm test
```

Запустить линтер:

```bash
npm run lint
```

Собрать:

```bash
npm run build
```

Все три проверки запускаются в CI на каждый коммит.

## Связанные проекты

- [rag-chat](https://github.com/Hakkee94/rag-chat) — RAG-чат на Next.js: база знаний, по которой ищет этот сервер.
- [rag-agent](https://github.com/Hakkee94/rag-agent) — Python-агент с вызовом инструментов над этой же базой.
- [telegram-chat](https://github.com/Hakkee94/telegram-chat) — веб-клиент Telegram с резюме переписки.
