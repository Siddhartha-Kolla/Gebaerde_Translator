import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';

type SignCardItem = {
  id: string;
  gloss: string;
  description: string;
  symbol: string;
};

const SIGN_SYMBOLS = ['✋', '🤟', '👋', '✌️', '👌', '🙌'];

export default function HomeScreen() {
  const [inputText, setInputText] = useState('');
  const [statusText, setStatusText] = useState('Bereit – wartet auf Texteingabe');
  const [llmTag, setLlmTag] = useState('LLM-Pipeline aktiv');
  const [cards, setCards] = useState<SignCardItem[]>([]);

  // Simulierte LLM-Anfrage (kann später durch echten fetch()-Call ersetzt werden)
  async function sendToLLM(userMessage: string): Promise<SignCardItem[]> {
    console.log('[Nutzer-Nachricht]:', userMessage);

    // Platzhalter für deinen späteren Backend/LLM-Aufruf:
    // const response = await fetch('https://dein-backend/api/translate-sign', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ text: userMessage }),
    // });

    const words = userMessage
      .trim()
      .replace(/[.,!?;:]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    const llmResponse: SignCardItem[] = words.map((word, index) => ({
      id: `${index}-${word}-${Date.now()}`,
      gloss: word.toUpperCase(),
      description: `Gebärde #${index + 1} · "${word}"`,
      symbol: SIGN_SYMBOLS[index % SIGN_SYMBOLS.length],
    }));

    console.log('[LLM-Rückgabe]:', llmResponse);
    return llmResponse;
  }

  async function handleTranslate() {
    const message = inputText.trim();
    if (!message) return;

    setStatusText('Sende Nachricht an LLM...');
    setLlmTag('Verarbeite...');

    const generatedCards = await sendToLLM(message);
    setCards(generatedCards);

    setStatusText(
      `Nachricht gesendet & ${generatedCards.length} Gebärden-Bild(er) empfangen.`
    );
    setLlmTag('Antwort empfangen');
    setInputText('');
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              Text zu <Text style={styles.titleAccent}>Gebärdensprache</Text>
            </Text>
            <Text style={styles.subtitle}>
              Gib einen Satz ein – das LLM zerlegt ihn in Gebärden-Glosses und zeigt passende Bildkarten.
            </Text>
          </View>

          {/* Eingabe-Panel */}
          <View style={styles.panel}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Nachricht eingeben</Text>
              {Platform.OS !== 'web' && (
                <Text style={styles.hint}>Ausgabe im Terminal</Text>
              )}
            </View>

            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder="z. B. Hallo wie geht es dir heute"
                placeholderTextColor="#64748b"
                returnKeyType="send"
                onSubmitEditing={handleTranslate}
              />
              <Pressable
                onPress={handleTranslate}
                style={({ pressed }) => [
                  styles.button,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.buttonText}>Translater</Text>
              </Pressable>
            </View>

            <View style={styles.statusBar}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>{statusText}</Text>
            </View>
          </View>

          {/* Ausgabe-Panel */}
          <View style={styles.panel}>
            <View style={styles.outputHeader}>
              <Text style={styles.outputTitle}>Generierte Gebärden-Sequenz</Text>
              <View style={styles.llmTag}>
                <Text style={styles.llmTagText}>{llmTag}</Text>
              </View>
            </View>

            {cards.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  Noch keine Nachricht gesendet. Gib oben einen Text ein und tippe auf{' '}
                  <Text style={styles.emptyBold}>Translater</Text>.
                </Text>
              </View>
            ) : (
              <View style={styles.cardsGrid}>
                {cards.map((item) => (
                  <View key={item.id} style={styles.signCard}>
                    <View style={styles.signImageBox}>
                      <Text style={styles.signSymbol}>{item.symbol}</Text>
                    </View>
                    <View style={styles.signCaption}>
                      <Text style={styles.gloss}>{item.gloss}</Text>
                      <Text style={styles.subtext}>{item.description}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#090d16',
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth || 960,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four || 16,
    paddingTop: 20,
    paddingBottom: (BottomTabInset || 24) + 24,
    gap: 20,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  title: {
    color: '#f1f5f9',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  titleAccent: {
    color: '#00d4ff',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 620,
    lineHeight: 20,
  },
  panel: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: 'rgba(0, 212, 255, 0.2)',
    borderRadius: 16,
    padding: 18,
    gap: 14,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  label: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  hint: {
    color: '#64748b',
    fontSize: 12,
  },
  inputRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  input: {
    flex: 1,
    minWidth: 220,
    backgroundColor: '#0b1120',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#f1f5f9',
    fontSize: 15,
  },
  button: {
    backgroundColor: '#00d4ff',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    color: '#04101d',
    fontWeight: '700',
    fontSize: 15,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22c55e',
  },
  statusText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  outputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
    flexWrap: 'wrap',
    gap: 8,
  },
  outputTitle: {
    color: '#f1f5f9',
    fontSize: 17,
    fontWeight: '600',
  },
  llmTag: {
    backgroundColor: 'rgba(0, 212, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 212, 255, 0.25)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  llmTagText: {
    color: '#00d4ff',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyState: {
    paddingVertical: 28,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyBold: {
    color: '#f1f5f9',
    fontWeight: '700',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  signCard: {
    width: 155,
    flexGrow: 1,
    backgroundColor: '#161f33',
    borderWidth: 1,
    borderColor: 'rgba(0, 212, 255, 0.2)',
    borderRadius: 14,
    overflow: 'hidden',
  },
  signImageBox: {
    height: 120,
    backgroundColor: '#0c1426',
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  signSymbol: {
    fontSize: 44,
  },
  signCaption: {
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  gloss: {
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  subtext: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
  },
});