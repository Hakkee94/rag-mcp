export type EmbedConfig = {
  base: string;
  model: string;
  apiKey: string;
};

export class EmbedError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "EmbedError";
  }
}

const EMBED_TIMEOUT_MS = 60000;

// Запрос эмбеддинга вопроса к OpenAI-совместимому API.
export async function embedQuery(
  text: string,
  config: EmbedConfig,
  signal?: AbortSignal,
): Promise<number[]> {
  let response: Response;
  try {
    response = await fetch(`${config.base}/embeddings`, {
      method: "POST",
      headers: embedHeaders(config.apiKey),
      body: JSON.stringify({model: config.model, input: [text]}),
      redirect: "manual",
      signal: AbortSignal.any(
        [signal, AbortSignal.timeout(EMBED_TIMEOUT_MS)].filter(Boolean) as AbortSignal[],
      ),
      cache: "no-store",
    });
  } catch (error) {
    // Сетевые ошибки (сервер не запущен, DNS, таймаут) — самое частое
    // на практике: оборачиваем в понятное сообщение вместо «fetch failed».
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new EmbedError("Эмбеддинг-сервис не ответил вовремя. Проверьте EMBED_BASE.", 504);
    }
    throw new EmbedError(
      `Эмбеддинг-сервис недоступен по адресу ${config.base}. Запущен ли Ollama?`,
      502,
    );
  }

  if (!response.ok) {
    throw new EmbedError(upstreamError(response.status), response.status >= 500 ? 502 : response.status);
  }

  const result = (await response.json().catch(() => null)) as {
    data?: Array<{embedding?: unknown; index?: number}>;
  } | null;

  const embedding = result?.data?.[0]?.embedding;
  if (!Array.isArray(embedding) || !embedding.length) {
    throw new EmbedError("Модель эмбеддингов вернула неожиданный формат ответа.", 502);
  }
  const vector = embedding.map((component) => Number(component));
  if (vector.some((component) => !Number.isFinite(component))) {
    throw new EmbedError("Модель эмбеддингов вернула нечисловой вектор.", 502);
  }
  return vector;
}

function embedHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {"Content-Type": "application/json"};
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function upstreamError(status: number): string {
  const messages: Record<number, string> = {
    400: "Модель эмбеддингов отклонила запрос. Проверьте EMBED_MODEL.",
    401: "Ключ эмбеддинг-модели отклонён. Проверьте EMBED_API_KEY.",
    404: "Модель эмбеддингов не найдена. Проверьте EMBED_MODEL и EMBED_BASE.",
    429: "Слишком много запросов к эмбеддинг-модели. Подождите немного.",
  };
  return messages[status] || `Эмбеддинг-сервис недоступен (HTTP ${status}).`;
}
