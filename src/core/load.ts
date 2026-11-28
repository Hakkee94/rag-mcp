import type {DocMeta, IndexedChunk, VectorStore} from "./types.js";

// Восстанавливает индекс rag-chat из JSON, отбрасывая битые записи
// и чанки, ссылающиеся на несуществующие документы.
export function parseIndex(json: string): VectorStore | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  const store = value as Partial<VectorStore> | null;
  if (!store || !Array.isArray(store.docs) || !Array.isArray(store.chunks)) {
    return null;
  }

  const validDocs = store.docs.filter(isValidDoc);
  const validDocIds = new Set(validDocs.map((doc) => doc.id));
  const validChunks = store.chunks.filter(
    (chunk) => isValidChunk(chunk) && validDocIds.has((chunk as IndexedChunk).docId),
  );
  return {docs: validDocs, chunks: validChunks};
}

function isValidDoc(doc: unknown): doc is DocMeta {
  const candidate = doc as Partial<DocMeta> | null;
  return Boolean(
    candidate &&
      typeof candidate.id === "string" &&
      typeof candidate.name === "string" &&
      typeof candidate.chunkCount === "number" &&
      typeof candidate.indexedAt === "number",
  );
}

function isValidChunk(chunk: unknown): chunk is IndexedChunk {
  const candidate = chunk as Partial<IndexedChunk> | null;
  return Boolean(
    candidate &&
      typeof candidate.chunkId === "string" &&
      typeof candidate.docId === "string" &&
      typeof candidate.text === "string" &&
      Array.isArray(candidate.vector) &&
      candidate.vector.every(
        (component) => typeof component === "number" && Number.isFinite(component),
      ),
  );
}
