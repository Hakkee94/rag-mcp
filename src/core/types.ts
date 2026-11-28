export type DocMeta = {
  id: string;
  name: string;
  chunkCount: number;
  indexedAt: number;
};

export type IndexedChunk = {
  chunkId: string;
  docId: string;
  text: string;
  vector: number[];
};

export type VectorStore = {
  docs: DocMeta[];
  chunks: IndexedChunk[];
};

export type SearchMatch = {
  docName: string;
  chunkId: string;
  text: string;
  score: number;
};
