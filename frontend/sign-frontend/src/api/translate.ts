import type { SignItem, TranslationResult } from '@/types/translation';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/**
 * Translate a German/English sentence into a sequence of DGS signs.
 *
 * Without EXPO_PUBLIC_API_URL a local mock is used, so the UI works before
 * the backend exists. This is the only place that talks to the backend.
 */
export async function translate(sentence: string): Promise<TranslationResult> {
  if (!API_URL) return mockTranslate(sentence);

  const response = await fetch(`${API_URL}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: sentence }),
  });
  if (!response.ok) {
    throw new Error(`Server antwortete mit Status ${response.status}`);
  }
  return normalizeResponse(sentence, await response.json());
}

/**
 * Map the raw server JSON to our internal model.
 * TODO: adapt to the real response shape once the backend contract is final.
 */
function normalizeResponse(sentence: string, raw: unknown): TranslationResult {
  const data = raw as { signs?: { gloss: string; media?: SignItem['media'] }[] };
  const signs = (data.signs ?? []).map((sign, index) => ({
    id: `${index}-${sign.gloss}`,
    gloss: sign.gloss,
    media: sign.media,
  }));
  return { sentence, signs };
}

async function mockTranslate(sentence: string): Promise<TranslationResult> {
  await new Promise((resolve) => setTimeout(resolve, 600));

  const signs = sentence
    .trim()
    .replace(/[.,!?;:]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => ({ id: `${index}-${word}`, gloss: word.toUpperCase() }));

  return { sentence, signs };
}
