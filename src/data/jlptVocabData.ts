export type JlptVocabLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export interface JlptVocabItem {
  id: string;
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  word: string;
  reading: string;
  romaji: string;
  meaningUz: string;
  partOfSpeech?: string;
  examples: {
    ja: string;
    romaji: string;
    uz: string;
  }[];
}

const vocabCache: Partial<Record<JlptVocabLevel, JlptVocabItem[]>> = {};
const pageCache = new Map<string, JlptVocabItem[]>();
const manifestCache = new Map<JlptVocabLevel, JlptVocabManifest>();

export interface JlptVocabManifest {
  level: JlptVocabLevel;
  total: number;
  chunkSize: number;
  chunks: { file: string; count: number }[];
}

function normalizeLevel(level: JlptVocabLevel | string): JlptVocabLevel | null {
  const normalized = (level || 'N5').toUpperCase() as JlptVocabLevel;
  return ['N5', 'N4', 'N3', 'N2', 'N1'].includes(normalized) ? normalized : null;
}

function levelBasePath(level: JlptVocabLevel): string {
  return `/data/vocab/chunks/${level.toLowerCase()}`;
}

export async function getVocabManifest(
  level: JlptVocabLevel | string,
): Promise<JlptVocabManifest> {
  const normalized = normalizeLevel(level);
  if (!normalized) throw new Error(`Unsupported JLPT vocabulary level: ${level}`);
  const cached = manifestCache.get(normalized);
  if (cached) return cached;

  const response = await fetch(`${levelBasePath(normalized)}/manifest.json`);
  if (!response.ok) throw new Error(`Vocabulary manifest returned HTTP ${response.status}`);
  const manifest = (await response.json()) as JlptVocabManifest;
  manifestCache.set(normalized, manifest);
  return manifest;
}

/** Loads one small vocabulary page instead of downloading an entire JLPT level. */
export async function loadVocabPage(
  level: JlptVocabLevel | string,
  pageIndex: number,
): Promise<{ items: JlptVocabItem[]; total: number; hasMore: boolean }> {
  const normalized = normalizeLevel(level);
  if (!normalized) return { items: [], total: 0, hasMore: false };

  const manifest = await getVocabManifest(normalized);
  const chunk = manifest.chunks[pageIndex];
  if (!chunk) return { items: [], total: manifest.total, hasMore: false };

  const cacheKey = `${normalized}:${pageIndex}`;
  let items = pageCache.get(cacheKey);
  if (!items) {
    const response = await fetch(`${levelBasePath(normalized)}/${chunk.file}`);
    if (!response.ok) throw new Error(`Vocabulary page returned HTTP ${response.status}`);
    const raw = await response.json();
    items = (Array.isArray(raw) ? raw : []) as JlptVocabItem[];
    pageCache.set(cacheKey, items);
  }

  return {
    items,
    total: manifest.total,
    hasMore: pageIndex + 1 < manifest.chunks.length,
  };
}

/**
 * Asynchronously loads vocabulary dataset for a specific JLPT level strictly on-demand.
 * Loads directly via Vite chunked dynamic imports with instant in-memory caching.
 * Prevents heavy network waterfalls and eliminates mobile thread blocking.
 */
export async function loadVocabByLevel(level: JlptVocabLevel | string): Promise<JlptVocabItem[]> {
  const normalized = normalizeLevel(level);
  if (!normalized) return [];
  if (vocabCache[normalized]) return vocabCache[normalized]!;

  try {
    const manifest = await getVocabManifest(normalized);
    const pages = await Promise.all(
      manifest.chunks.map((_, pageIndex) => loadVocabPage(normalized, pageIndex)),
    );
    const items = pages.flatMap((page) => page.items);
    vocabCache[normalized] = items;
    return items;
  } catch (err) {
    console.error(`[jlptVocabData] Failed to lazy-load vocab for ${normalized}:`, err);
    return [];
  }
}

/**
 * Loads vocabulary for all JLPT levels concurrently.
 */
export async function loadAllVocab(): Promise<JlptVocabItem[]> {
  const levels: JlptVocabLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
  const results = await Promise.all(levels.map((lvl) => loadVocabByLevel(lvl)));
  return results.flat();
}

/**
 * Backward-compatible stub
 */
export const JLPT_VOCAB_DATA: JlptVocabItem[] = [];
