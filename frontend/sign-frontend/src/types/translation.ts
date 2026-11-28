/** Kind of gloss, as reported by the DGS backend. */
export type SignType = 'gebaerde' | 'fingeralphabet' | 'zahl' | 'index' | 'klassifikator';

/** Video for one sign, from the video server (SignDict). */
export type SignVideo = {
  url: string;
  author: string | null;
  license: string | null;
  copyright: string | null;
  /** Page of the video on the source site. */
  sourceUrl: string | null;
  /**
   * Part of the clip in which the sign actually happens, in seconds. The rest
   * is rest pose before and after. Null plays the whole clip.
   */
  trimStart: number | null;
  trimEnd: number | null;
  /** The word of the dictionary entry this clip belongs to, e.g. "er, sie, es". */
  label?: string;
};

/** One sign in the translated sequence. */
export type SignItem = {
  id: string;
  /** DGS gloss, e.g. "MORGEN" or "IX-ich". */
  gloss: string;
  type: SignType;
  /** Index into `TranslationResult.sentences`. */
  sentenceIndex: number;
  /** Set on letters that spell a word which has no clip of its own. */
  spelledWord?: string;
  /** Missing when the video server has no clip for this gloss. */
  video?: SignVideo;
};

export type SentenceInfo = {
  original: string;
  /** Non-manual signals, e.g. "Augenbrauen hoch". */
  mimik: string | null;
};

export type TranslationResult = {
  id: string;
  createdAt: number;
  /** The text the user entered. */
  original: string;
  sentences: SentenceInfo[];
  /** All signs in DGS order, across sentences. */
  signs: SignItem[];
  /** Remarks from the model or the app, shown below the player. */
  notes: string[];
};
