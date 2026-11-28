/**
 * Placeholder for the sign output format (image / video / avatar clip ...).
 * The backend contract is not decided yet, so the UI treats it as opaque:
 * only `SignRenderer` ever looks inside it. Replace this type once the
 * sign server's response is known.
 */
export type SignMedia = Record<string, unknown>;

/** One sign in the translated sequence. */
export type SignItem = {
  id: string;
  /** DGS gloss, e.g. "MORGEN" */
  gloss: string;
  /** Output for this gloss - optional until the sign server exists. */
  media?: SignMedia;
};

export type TranslationResult = {
  /** The sentence the user typed. */
  sentence: string;
  /** Ordered signs in DGS word order. */
  signs: SignItem[];
};
