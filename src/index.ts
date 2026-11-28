#!/usr/bin/env node
import {readFile} from "node:fs/promises";
import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {z} from "zod";
import {embedQuery, type EmbedConfig} from "./core/embed.js";
import {parseIndex} from "./core/load.js";
import {formatMatches, searchTopK} from "./core/search.js";
import type {VectorStore} from "./core/types.js";

// Переменные окружения:
//   KB_INDEX_PATH — путь к индексу rag-chat (.rag-data/index.json), обязателен;
//   EMBED_BASE    — базовый адрес OpenAI-совместимого API эмбеддингов;
//   EMBED_MODEL   — модель эмбеддингов, обязательна;
//   EMBED_API_KEY — ключ API (не нужен локальному Ollama).
function readEmbedConfig(): EmbedConfig | null {
  const model = process.env.EMBED_MODEL;
  if (!model) {
    return null;
  }
  const base = (process.env.EMBED_BASE || "http://127.0.0.1:11434/v1").replace(/\/+$/, "");
  return {base, model, apiKey: process.env.EMBED_API_KEY || ""};
}

async function readStore(indexPath: string): Promise<VectorStore> {
  let raw: string;
  try {
    raw = await readFile(indexPath, "utf8");
  } catch {
    throw new Error(
      `Файл индекса не найден: ${indexPath}. Проиндексируйте документы в rag-chat и укажите путь в KB_INDEX_PATH.`,
    );
  }
  const store = parseIndex(raw);
  if (!store) {
    throw new Error(`Файл индекса повреждён или не является индексом rag-chat: ${indexPath}.`);
  }
  return store;
}

async function main() {
  const indexPath = process.env.KB_INDEX_PATH || ".rag-data/index.json";
  const embedConfig = readEmbedConfig();
  if (!embedConfig) {
    console.error("rag-mcp: задайте переменную окружения EMBED_MODEL (и EMBED_BASE/EMBED_API_KEY для облачных провайдеров).");
    process.exit(1);
  }

  let store: VectorStore;
  try {
    store = await readStore(indexPath);
  } catch (error) {
    console.error(`rag-mcp: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }

  const server = new McpServer({
    name: "rag-mcp",
    version: "0.1.0",
  });

  server.tool(
    "search_knowledge_base",
    "Семантический поиск по документам пользователя: возвращает ближайшие по смыслу фрагменты с именами документов и процентом схожести.",
    {
      query: z.string().min(1).max(2000).describe("Поисковый запрос на естественном языке"),
      limit: z.number().int().min(1).max(20).default(5).describe("Сколько фрагментов вернуть"),
    },
    async ({query, limit}) => {
      if (!store.chunks.length) {
        return {content: [{type: "text", text: "База знаний пуста: проиндексируйте документы в rag-chat."}]};
      }
      const queryVector = await embedQuery(query, embedConfig);
      const matches = searchTopK(store, queryVector, limit);
      return {content: [{type: "text", text: formatMatches(matches)}]};
    },
  );

  server.tool(
    "list_documents",
    "Список документов в базе знаний: имена и количество проиндексированных фрагментов.",
    {},
    async () => {
      const lines = store.docs.length
        ? store.docs.map((doc) => `${doc.name} — ${doc.chunkCount} фрагм.`)
        : ["База знаний пуста."];
      return {content: [{type: "text", text: lines.join("\n")}]};
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`rag-mcp: запущен, индекс ${indexPath} (${store.docs.length} документов, ${store.chunks.length} фрагментов)`);
}

main().catch((error) => {
  console.error(`rag-mcp: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
