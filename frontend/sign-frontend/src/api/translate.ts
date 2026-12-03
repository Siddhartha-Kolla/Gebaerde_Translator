import { FileSystemUploadType, uploadAsync } from 'expo-file-system/legacy';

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
 * Addresses come from the settings ("Erweitert"), or else from EXPO_PUBLIC_DGS_API_URL and
 * EXPO_PUBLIC_VIDEO_API_URL. Without a DGS address the app runs in demo mode with local sample data.
 */
const ENV = {
  dgsUrl: clean(process.env.EXPO_PUBLIC_DGS_API_URL),
  videoUrl: clean(process.env.EXPO_PUBLIC_VIDEO_API_URL),
  /**
   * Shared secret for both backends (APP_TOKEN there). It is part of the app bundle, so it only keeps
   * bots and casual visitors out. The backend limits requests per sender on top of that.
   */
  appToken: process.env.EXPO_PUBLIC_APP_TOKEN?.trim() || null,
};

type Active = { dgsUrl: string | null; videoUrl: string | null; appToken: string | null };
let active: Active = { ...ENV };

/** Addresses typed in the settings. An empty field falls back to the value from the build. */
export type ServerOverrides = { dgsUrl?: string; videoUrl?: string; appToken?: string };

export function configureServers(overrides: ServerOverrides): void {
  active = {
    dgsUrl: clean(overrides.dgsUrl) ?? ENV.dgsUrl,
    videoUrl: clean(overrides.videoUrl) ?? ENV.videoUrl,
    appToken: overrides.appToken?.trim() || ENV.appToken,
  };
}

/** The addresses in use right now. Read through the getters, they change when the settings do. */
export const apiConfig = {
  get dgsUrl() {
    return active.dgsUrl;
  },
  get videoUrl() {
    return active.videoUrl;
  },
  get hasToken() {
    return active.appToken !== null;
  },
  /** What the build was made with, shown as a hint in the settings. */
  env: ENV,
};

/** Is a server reachable? Used by the connection test in the settings. */
export async function checkServer(kind: 'dgs' | 'video'): Promise<'ok' | 'unreachable' | 'denied' | 'unset'> {
  const base = kind === 'dgs' ? active.dgsUrl : active.videoUrl;
  if (!base) return 'unset';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // /health is open for the translation server, the video server answers on its root path.
    const url = kind === 'dgs' ? `${base}/health` : `${base}/`;
    const response = await fetch(url, { signal: controller.signal, headers: authHeaders(url) });
    if (response.status === 401) return 'denied';
    return response.ok ? 'ok' : 'unreachable';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timer);
  }
}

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

export type VideoEntry = {
  found: boolean;
  video_url: string | null;
  license: string | null;
  copyright: string | null;
  original_href: string | null;
  author: string | null;
  matched_text?: string | null;
  trim_start?: number | null;
  trim_end?: number | null;
  /** Letter clips, when the word has no clip of its own but can be spelled. */
  spelling?: (VideoEntry & { letter: string })[] | null;
};

type VideoResponse = { dictionary: Record<string, VideoEntry> };

export async function translateText(
  text: string,
  options: { signal?: AbortSignal; onStep?: (step: TranslateStep) => void } = {},
): Promise<TranslationResult> {
  const { signal, onStep } = options;

  const DGS_URL = active.dgsUrl;
  const VIDEO_URL = active.videoUrl;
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
  let signs: SignItem[] = dgs.saetze.flatMap((s, si) =>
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
      signs = await attachVideos(signs, VIDEO_URL, signal);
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
 *
 * The file is uploaded natively (multipart, field "audio"), which is more
 * reliable for local files than building a FormData body for fetch.
 */
export async function transcribeAudio(fileUri: string, signal?: AbortSignal): Promise<string> {
  const DGS_URL = active.dgsUrl;
  if (!DGS_URL) {
    throw new ApiError('Spracheingabe braucht den Übersetzungs-Server. Trage seine Adresse in den Einstellungen unter „Erweitert“ ein.');
  }
  const url = `${DGS_URL}/api/v1/transkribieren`;
  if (__DEV__) console.log(`[api] upload ${fileUri} -> ${url}`);

  let result: { status: number; body: string };
  try {
    result = await withAbortAndTimeout(
      uploadAsync(url, fileUri, {
        httpMethod: 'POST',
        headers: authHeaders(url),
        uploadType: FileSystemUploadType.MULTIPART,
        fieldName: 'audio',
        mimeType: 'audio/mp4',
      }),
      signal,
      60_000,
    );
  } catch (error) {
    if (signal?.aborted) throw error;
    if (__DEV__) console.warn('[api] upload failed', error);
    if (error instanceof ApiError) throw error;
    throw new ApiError('Die Aufnahme konnte nicht hochgeladen werden. Prüfe die Verbindung zum Server.');
  }

  if (__DEV__) console.log(`[api] upload answered ${result.status}`);
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError(messageFor(result.status, detailOf(result.body)));
  }
  try {
    return (JSON.parse(result.body) as { text: string }).text.trim();
  } catch {
    throw new ApiError('Die Antwort des Servers war unlesbar.');
  }
}

function withAbortAndTimeout<T>(task: Promise<T>, signal: AbortSignal | undefined, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new ApiError('Der Server hat zu lange gebraucht. Versuche es gleich noch einmal.')),
      ms,
    );
    const onAbort = () => reject(new Error('aborted'));
    signal?.addEventListener('abort', onAbort);
    task.then(resolve, reject).finally(() => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    });
  });
}

/** Tell the backend that a translation is wrong. Optionally with the correct glosses. */
export async function sendFeedback(
  input: { original: string; glossen: string; korrektur?: string; kommentar?: string },
  signal?: AbortSignal,
): Promise<void> {
  const DGS_URL = active.dgsUrl;
  if (!DGS_URL) throw new ApiError('Rückmeldungen brauchen den Server.');
  await postJson(
    `${DGS_URL}/api/v1/feedback`,
    {
      original: input.original,
      glossen_text: input.glossen,
      korrektur: input.korrektur?.trim() || undefined,
      kommentar: input.kommentar?.trim() || undefined,
    },
    { signal, timeoutMs: 20_000 },
  );
}

/** Look up a clip for every gloss that can have one and attach it. */
/**
 * Attach a clip to every sign. A word without a clip of its own is replaced by
 * the clips of its letters (fingerspelling), when the server has all of them.
 */
async function attachVideos(signs: SignItem[], baseUrl: string, signal?: AbortSignal): Promise<SignItem[]> {
  const queryOf = signs.map((s) => videoQuery(s));
  const words = [...new Set(queryOf.filter((q): q is string => !!q))];
  if (words.length === 0) return signs;

  const response = await postJson<VideoResponse>(
    `${baseUrl}/api/glossary-videos`,
    { glossary_text: words.join(' ') },
    { signal, timeoutMs: 90_000 },
  );

  return signs.flatMap((sign, i): SignItem[] => {
    const query = queryOf[i];
    const entry = query ? response.dictionary[query.toLowerCase()] : undefined;

    if (entry?.found && entry.video_url) return [{ ...sign, video: toVideo(entry) }];

    const letters = entry?.spelling;
    if (letters && letters.length > 0 && letters.every((l) => l.found && l.video_url)) {
      return letters.map((letter, k) => ({
        id: `${sign.id}.${k}`,
        gloss: letter.letter.toUpperCase(),
        type: 'fingeralphabet',
        sentenceIndex: sign.sentenceIndex,
        spelledWord: sign.gloss,
        video: toVideo(letter),
      }));
    }
    return [sign];
  });
}

export function toVideo(entry: VideoEntry): SignVideo {
  return {
    url: entry.video_url as string,
    author: entry.author,
    license: entry.license,
    copyright: entry.copyright,
    sourceUrl: entry.original_href,
    label: entry.matched_text ?? undefined,
    trimStart: entry.trim_start ?? null,
    trimEnd: entry.trim_end ?? null,
  };
}

/**
 * The video server takes the glosses as they are, one token per sign: KINO,
 * ICH, ER/SIE, a single letter (M A I) or a number. It matches pronoun pairs
 * and letters itself, so nothing is rewritten here except stray punctuation.
 */
function videoQuery(sign: SignItem): string | null {
  const word = sign.gloss.replace(/[.,!?;:„“"'()]/g, '').trim().split(/\s+/)[0];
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

export function postJson<T>(
  url: string,
  body: unknown,
  options: { signal?: AbortSignal; timeoutMs: number },
): Promise<T> {
  return post<T>(url, JSON.stringify(body), { 'Content-Type': 'application/json', ...authHeaders(url) }, options);
}

/** GET with the same timeout, token and error handling as the POST calls. */
export function getJson<T>(url: string, options: { signal?: AbortSignal; timeoutMs: number }): Promise<T> {
  return post<T>(url, undefined, authHeaders(url), options, 'GET');
}

async function post<T>(
  url: string,
  body: BodyInit | undefined,
  headers: Record<string, string>,
  { signal, timeoutMs }: { signal?: AbortSignal; timeoutMs: number },
  method: 'POST' | 'GET' = 'POST',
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
      method,
      headers,
      body,
      signal: controller.signal,
    });
    if (!response.ok) throw new ApiError(await errorMessage(response));
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal?.aborted) throw error;
    if (__DEV__) console.warn('[api] request failed', url, error);
    if (timedOut) throw new ApiError('Der Server hat zu lange gebraucht. Versuche es gleich noch einmal.');
    throw new ApiError('Der Server ist nicht erreichbar. Prüfe die Verbindung und die Server-Adresse.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function errorMessage(response: Response): Promise<string> {
  let body = '';
  try {
    body = await response.text();
  } catch {
    // fall back to the status code below
  }
  return messageFor(response.status, detailOf(body));
}

/** FastAPI error bodies look like {"detail": "..."}. */
function detailOf(body: string): string {
  try {
    const data = JSON.parse(body) as { detail?: unknown };
    return typeof data.detail === 'string' ? data.detail : '';
  } catch {
    return '';
  }
}

function messageFor(status: number, detail: string): string {
  if (status === 401) return 'Diese App ist für den Server nicht freigeschaltet. Prüfe das App-Token in den Einstellungen unter „Erweitert“.';
  if (status === 429) return detail || 'Zu viele Anfragen. Bitte kurz warten.';
  if (status === 415) return detail || 'Dieses Audioformat wird nicht unterstützt.';
  if (status === 413) return detail || `Der Text ist zu lang (höchstens ${MAX_INPUT_CHARS} Zeichen).`;
  if (status === 422) return detail || 'Dieser Text kann nicht übersetzt werden.';
  if (status === 502) return detail || 'Die Übersetzung ist gerade nicht verfügbar.';
  return detail || `Der Server meldet einen Fehler (${status}).`;
}

/** The token is only sent to our own two backends, never to other hosts. */
function authHeaders(url: string): Record<string, string> {
  const { dgsUrl, videoUrl, appToken } = active;
  const ours = (dgsUrl && url.startsWith(dgsUrl)) || (videoUrl && url.startsWith(videoUrl));
  return appToken && ours ? { 'X-App-Token': appToken } : {};
}

/** Trims the address, drops a trailing slash and assumes http:// when no scheme was typed. */
function clean(url: string | undefined): string | null {
  const trimmed = url?.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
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
