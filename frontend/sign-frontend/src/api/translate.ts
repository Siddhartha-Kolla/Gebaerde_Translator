import type {
  SentenceInfo,
  SignItem,
  SignType,
  SignVideo,
  TranslationResult,
} from '@/types/translation';

/**
 * Two servers, called one after the other:
 *  1. dgs-backend   POST /api/v1/uebersetzen     German text -> DGS glosses
 *  2. bild-server   POST /api/glossary-videos    glosses -> video clip per word
 *
 * Addresses come from EXPO_PUBLIC_DGS_API_URL and EXPO_PUBLIC_VIDEO_API_URL.
 * Without the first one the app runs in demo mode with local sample data.
 */
const DGS_URL = clean(process.env.EXPO_PUBLIC_DGS_API_URL);
const VIDEO_URL = clean(process.env.EXPO_PUBLIC_VIDEO_API_URL);

export const apiConfig = { dgsUrl: DGS_URL, videoUrl: VIDEO_URL } as const;

/** Server limit, see MAX_INPUT_CHARS in the backend. */
export const MAX_INPUT_CHARS = 2000;

export type TranslateStep = 'dgs' | 'videos';

export class ApiError extends Error {}

type DgsResponse = {
  original: string;
  saetze: {
    original: string;
    glossen: { glosse: string; typ: SignType }[];
    mimik: string | null;
  }[];
  hinweise: string[];
};

type VideoEntry = {
  found: boolean;
  video_url: string | null;
  license: string | null;
  copyright: string | null;
  original_href: string | null;
  author: string | null;
};

type VideoResponse = { dictionary: Record<string, VideoEntry> };

export async function translateText(
  text: string,
  options: { signal?: AbortSignal; onStep?: (step: TranslateStep) => void } = {},
): Promise<TranslationResult> {
  const { signal, onStep } = options;

  if (!DGS_URL) return demoTranslate(text, signal);

  onStep?.('dgs');
  if (__DEV__) console.log(`[api] POST ${DGS_URL}/api/v1/uebersetzen`);
  const startedAt = Date.now();
  const dgs = await postJson<DgsResponse>(
    `${DGS_URL}/api/v1/uebersetzen`,
    { text },
    { signal, timeoutMs: 120_000 },
  );

  if (__DEV__) console.log(`[api] translation received after ${Date.now() - startedAt} ms`);

  const sentences: SentenceInfo[] = dgs.saetze.map((s) => ({
    original: s.original,
    mimik: s.mimik,
  }));
  const signs: SignItem[] = dgs.saetze.flatMap((s, si) =>
    s.glossen.map((g, gi) => ({
      id: `${si}-${gi}`,
      gloss: g.glosse,
      type: g.typ,
      sentenceIndex: si,
    })),
  );
  const notes = [...dgs.hinweise];

  // The video server is optional. Without an address only the glosses are shown.
  if (VIDEO_URL) {
    onStep?.('videos');
    try {
      await attachVideos(signs, VIDEO_URL, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      notes.push('Die Gebärdenvideos konnten nicht geladen werden. Es werden nur die Glossen angezeigt.');
    }
  }

  return buildResult(text, sentences, signs, notes);
}

/**
 * Send a recording to the backend and get the recognised German text back.
 * The text is not translated yet, so the user can correct it first.
 */
export async function transcribeAudio(fileUri: string, signal?: AbortSignal): Promise<string> {
  if (!DGS_URL) {
    throw new ApiError('Spracheingabe braucht den DGS-Server. Trage EXPO_PUBLIC_DGS_API_URL in .env.local ein.');
  }
  const form = new FormData();
  // React Native uploads files described by uri, name and type.
  form.append('audio', { uri: fileUri, name: 'aufnahme.m4a', type: 'audio/mp4' } as unknown as Blob);

  const data = await post<{ text: string }>(`${DGS_URL}/api/v1/transkribieren`, form, {}, { signal, timeoutMs: 60_000 });
  return data.text.trim();
}

/** Look up a clip for every gloss that can have one and attach it. */
async function attachVideos(signs: SignItem[], baseUrl: string, signal?: AbortSignal) {
  const queryOf = signs.map((s) => videoQuery(s));
  const words = [...new Set(queryOf.filter((q): q is string => !!q))];
  if (words.length === 0) return;

  const response = await postJson<VideoResponse>(
    `${baseUrl}/api/glossary-videos`,
    { glossary_text: words.join(' ') },
    { signal, timeoutMs: 90_000 },
  );

  signs.forEach((sign, i) => {
    const query = queryOf[i];
    const entry = query ? response.dictionary[query.toLowerCase()] : undefined;
    if (entry?.found && entry.video_url) {
      sign.video = toVideo(entry);
    }
  });
}

function toVideo(entry: VideoEntry): SignVideo {
  return {
    url: entry.video_url as string,
    author: entry.author,
    license: entry.license,
    copyright: entry.copyright,
    sourceUrl: entry.original_href,
  };
}

/**
 * The video server splits its input at spaces and hyphens, so every gloss is
 * reduced to one plain word. Pointing signs (IX-ich, POSS-mein) are looked up
 * by the word after the prefix. Fingerspelling has no clip and is shown as
 * letters instead.
 */
function videoQuery(sign: SignItem): string | null {
  if (sign.type === 'fingeralphabet') return null;
  let word = sign.gloss.trim();
  if (sign.type === 'index') {
    word = word.replace(/^(IX|POSS)-/i, '').split('/')[0];
  }
  word = word.replace(/[^\p{L}\p{N}]/gu, '');
  return word || null;
}

function buildResult(
  original: string,
  sentences: SentenceInfo[],
  signs: SignItem[],
  notes: string[],
): TranslationResult {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    createdAt: Date.now(),
    original,
    sentences,
    signs,
    notes,
  };
}

/* ---------------------------------------------------------------- */

function postJson<T>(
  url: string,
  body: unknown,
  options: { signal?: AbortSignal; timeoutMs: number },
): Promise<T> {
  return post<T>(url, JSON.stringify(body), { 'Content-Type': 'application/json' }, options);
}

async function post<T>(
  url: string,
  body: BodyInit,
  headers: Record<string, string>,
  { signal, timeoutMs }: { signal?: AbortSignal; timeoutMs: number },
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    });
    if (!response.ok) throw new ApiError(await errorMessage(response));
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal?.aborted) throw error;
    if (timedOut) throw new ApiError('Der Server hat zu lange gebraucht. Versuche es gleich noch einmal.');
    throw new ApiError('Der Server ist nicht erreichbar. Prüfe die Verbindung und die Server-Adresse.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function errorMessage(response: Response): Promise<string> {
  let detail = '';
  try {
    const data = (await response.json()) as { detail?: unknown };
    if (typeof data.detail === 'string') detail = data.detail;
  } catch {
    // ignore, fall back to the status text below
  }
  if (response.status === 415) return detail || 'Dieses Audioformat wird nicht unterstützt.';
  if (response.status === 413) return detail || `Der Text ist zu lang (höchstens ${MAX_INPUT_CHARS} Zeichen).`;
  if (response.status === 422) return detail || 'Dieser Text kann nicht übersetzt werden.';
  if (response.status === 502) return detail || 'Die Übersetzung ist gerade nicht verfügbar.';
  return detail || `Der Server meldet einen Fehler (${response.status}).`;
}

function clean(url: string | undefined): string | null {
  const trimmed = url?.trim().replace(/\/+$/, '');
  return trimmed ? trimmed : null;
}

/** Local stand-in so the UI can be built and tested without servers. */
async function demoTranslate(text: string, signal?: AbortSignal): Promise<TranslationResult> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  if (signal?.aborted) throw new Error('aborted');

  const words = text
    .replace(/[.,!?;:]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const signs: SignItem[] = words.map((w, i) => ({
    id: `0-${i}`,
    gloss: w.toUpperCase(),
    type: 'gebaerde',
    sentenceIndex: 0,
  }));
  return buildResult(
    text,
    [{ original: text, mimik: null }],
    signs,
    ['Demo-Modus: Es ist kein Server eingestellt. Die Glossen sind die eingegebenen Wörter in Großbuchstaben.'],
  );
}
