import { StyleSheet, Text, View } from 'react-native';

import type { SignItem } from '@/types/translation';

/**
 * Renders ONE sign.
 *
 * This is the single place that knows what the output looks like. Today it
 * shows a placeholder tile. When the sign server's format is decided
 * (image / video / illustration / 3D avatar), switch on `item.media` here -
 * no other screen or component needs to change.
 */
export function SignRenderer({ item }: { item: SignItem }) {
  return (
    <View style={styles.card}>
      <View style={styles.media}>
        <Text style={styles.placeholder}>✋</Text>
      </View>
      <Text style={styles.gloss}>{item.gloss}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 155,
    flexGrow: 1,
    backgroundColor: '#161f33',
    borderWidth: 1,
    borderColor: 'rgba(0, 212, 255, 0.2)',
    borderRadius: 14,
    overflow: 'hidden',
  },
  media: {
    height: 120,
    backgroundColor: '#0c1426',
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  placeholder: {
    fontSize: 44,
  },
  gloss: {
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
    textAlign: 'center',
    padding: 12,
  },
});
