import { StyleSheet, View } from 'react-native';

import type { SignItem } from '@/types/translation';

import { SignRenderer } from './sign-renderer';

/**
 * Shows the translated sequence of signs. Layout only - how a single sign
 * looks is decided by `SignRenderer`. Later this can become a sequential
 * player (play / pause / speed) without touching the screen.
 */
export function SignStage({ signs }: { signs: SignItem[] }) {
  return (
    <View style={styles.grid}>
      {signs.map((item) => (
        <SignRenderer key={item.id} item={item} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
});
