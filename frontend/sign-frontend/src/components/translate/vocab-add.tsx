import { BookmarkCheck, BookmarkPlus } from 'lucide-react-native';

import { ToggleChip } from '@/components/ui/toggle-chip';
import { useVocabulary } from '@/store/vocabulary';
import type { SignItem } from '@/types/translation';

/** The word of a sign as it is written in the dictionary, or the gloss in normal case. */
export function wordOf(sign: SignItem): string {
  if (sign.video?.label) return sign.video.label;
  const lower = sign.gloss.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Saves the sign that is on screen as a vocabulary card, or takes it out again.
 * Letters of spelled words are skipped, they are practised in the alphabet trainer.
 */
export function VocabAdd({ sign }: { sign: SignItem }) {
  const vocabulary = useVocabulary();
  if (!sign.video || sign.type === 'fingeralphabet') return null;

  const saved = vocabulary.has(sign.video.url);
  const word = wordOf(sign);

  return (
    <ToggleChip
      icon={saved ? BookmarkCheck : BookmarkPlus}
      label={saved ? `„${word}“ in Vokabeln` : `„${word}“ lernen`}
      active={saved}
      onPress={() => (saved ? vocabulary.remove(sign.video!.url) : vocabulary.add(word, sign.video!))}
    />
  );
}
