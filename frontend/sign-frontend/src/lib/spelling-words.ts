/**
 * Everyday German words for the spelling exercise. Short and common, so the exercise trains reading
 * fingerspelling and not vocabulary. Only letters the alphabet clips cover (A to Z, Ä, Ö, Ü).
 */
export const SPELLING_WORDS = [
  'HAUS', 'BAUM', 'MAMA', 'PAPA', 'OMA', 'OPA', 'KATZE', 'HUND', 'BROT', 'APFEL',
  'WASSER', 'SCHULE', 'BERLIN', 'HAMBURG', 'KÖLN', 'TISCH', 'STUHL', 'AUTO', 'ZUG', 'BUS',
  'KINO', 'FILM', 'MUSIK', 'FREUND', 'BLUME', 'SONNE', 'MOND', 'REGEN', 'SCHNEE', 'KAFFEE',
  'MILCH', 'KÄSE', 'KIND', 'BUCH', 'STIFT', 'BLAU', 'ROT', 'GRÜN', 'GELB', 'SCHWARZ',
  'WEISS', 'HOCH', 'KLEIN', 'GROSS', 'NACHT', 'TAG', 'WOCHE', 'JAHR', 'WALD', 'STADT',
];

/** A random word that is not `previous` and whose letters all have a clip. */
export function pickWord(available: (letter: string) => boolean, previous?: string, random = Math.random): string {
  const candidates = SPELLING_WORDS.filter((w) => w !== previous && [...w].every(available));
  if (candidates.length === 0) return SPELLING_WORDS[0];
  return candidates[Math.floor(random() * candidates.length)];
}

/** Compare an answer with the word, ignoring case and spaces. "ss" counts for "ß". */
export function isCorrectAnswer(answer: string, word: string): boolean {
  const clean = (text: string) => text.replace(/\s+/g, '').replace(/ß/g, 'SS').toUpperCase();
  return clean(answer) === clean(word);
}
