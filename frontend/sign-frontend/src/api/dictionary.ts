import { ApiError, apiConfig, getJson, postJson, toVideo, type VideoEntry } from '@/api/translate';
import { loadJson, saveJson } from '@/lib/storage';
import type { SignVideo } from '@/types/translation';

/** One dictionary entry with its clip. A word can have several entries, for example regional variants. */
export type DictionaryEntry = {
  id: string;
  /** The word as SignDict writes it, e.g. "Kino" or "er, sie, es". */
  text: string;
  /** True when the entry is the searched word itself, false for similar words. */
  exact: boolean;
  video: SignVideo;
};

type SearchResponse = {
  results: {
    id: string;
    text: string;
    exact: boolean;
    video_url: string;
    author: string | null;
    license: string | null;
    copyright: string | null;
    original_href: string | null;
    trim_start: number | null;
    trim_end: number | null;
  }[];
};

function videoServer(): string {
  if (!apiConfig.videoUrl) {
    throw new ApiError('Das braucht den Video-Server. Trage seine Adresse in den Einstellungen unter „Erweitert“ ein.');
  }
  return apiConfig.videoUrl;
}

export async function searchDictionary(query: string, signal?: AbortSignal): Promise<DictionaryEntry[]> {
  const base = videoServer();
  const response = await getJson<SearchResponse>(`${base}/api/search?q=${encodeURIComponent(query)}&limit=12`, {
    signal,
    timeoutMs: 30_000,
  });
  return response.results.map((r) => ({
    id: r.id,
    text: r.text,
    exact: r.exact,
    video: {
      url: r.video_url,
      author: r.author,
      license: r.license,
      copyright: r.copyright,
      sourceUrl: r.original_href,
      trimStart: r.trim_start,
      trimEnd: r.trim_end,
      label: r.text,
    },
  }));
}

export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Ä', 'Ö', 'Ü'];
export const DIGITS = [...'0123456789'];

export type SignSet = Record<string, SignVideo>;

const STORAGE_KEY = 'fingeralphabet:v1';

/** Clips for letters and digits. They are kept on the device, so the alphabet also opens without a connection. */
export async function loadAlphabet(signal?: AbortSignal): Promise<SignSet> {
  const stored = await loadJson<SignSet>(STORAGE_KEY, {});
  if (Object.keys(stored).length >= LETTERS.length) return stored;

  const base = videoServer();
  const response = await postJson<{ dictionary: Record<string, VideoEntry> }>(
    `${base}/api/glossary-videos`,
    { glossary_text: [...LETTERS, ...DIGITS].join(' ') },
    { signal, timeoutMs: 120_000 },
  );

  const set: SignSet = {};
  for (const symbol of [...LETTERS, ...DIGITS]) {
    const entry = response.dictionary[symbol.toLowerCase()];
    if (entry?.found && entry.video_url) set[symbol] = toVideo(entry);
  }
  if (Object.keys(set).length > 0) await saveJson(STORAGE_KEY, set);
  return set;
}
