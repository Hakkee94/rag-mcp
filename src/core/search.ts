import type {SearchMatch, VectorStore} from "./types.js";

export const DEFAULT_SEARCH_LIMIT = 5;
export const MAX_SEARCH_LIMIT = 20;

/** Косинусная близость двух векторов; нулевой вектор даёт 0. */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Размерность векторов не совпадает: ${a.length} и ${b.length}.`);
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < a.length; index++) {
    dot += a[index] * b[index];
    normA += a[index] * a[index];
    normB += b[index] * b[index];
  }
  if (normA === 0 || normB === 0) {
    return 0;
  }
  return dot / Math.sqrt(normA * normB);
}

export function searchTopK(
  store: VectorStore,
  queryVector: readonly number[],
  limit = DEFAULT_SEARCH_LIMIT,
): SearchMatch[] {
  const boundedLimit = Math.max(1, Math.min(limit, MAX_SEARCH_LIMIT));
  const docName = new Map(store.docs.map((doc) => [doc.id, doc.name]));
  return store.chunks
    .map((chunk) => ({
      chunkId: chunk.chunkId,
      docName: docName.get(chunk.docId) ?? chunk.docId,
      text: chunk.text,
      score: cosineSimilarity(queryVector, chunk.vector),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, boundedLimit);
}

// Собирает результаты поиска в текст для модели: нумерованные фрагменты
// с именами документов и процентом схожести.
export function formatMatches(matches: SearchMatch[]): string {
  if (!matches.length) {
    return "Ничего не найдено: в базе знаний нет подходящих фрагментов.";
  }
  return matches
    .map(
      (match, index) =>
        `[${index + 1}] ${match.docName} (схожесть ${Math.round(match.score * 100)}%)\n${match.text.trim()}`,
    )
    .join("\n\n");
}
