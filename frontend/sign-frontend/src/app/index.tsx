import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SignStage } from '@/components/sign/sign-stage';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTranslation } from '@/hooks/use-translation';

export default function HomeScreen() {
  const [inputText, setInputText] = useState('');
  const { state, translate } = useTranslation();
  const isLoading = state.status === 'loading';

  function handleTranslate() {
    if (isLoading) return;
    translate(inputText);
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.title}>
              Text zu <Text style={styles.titleAccent}>Gebärdensprache</Text>
            </Text>
            <Text style={styles.subtitle}>
              Gib einen Satz ein – er wird in Deutsche Gebärdensprache (DGS) übersetzt.
            </Text>
          </View>

          <View style={styles.panel}>
            <Text style={styles.label}>Nachricht eingeben</Text>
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
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.button,
                  (pressed || isLoading) && styles.buttonPressed,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator color="#04101d" />
                ) : (
                  <Text style={styles.buttonText}>Übersetzen</Text>
                )}
              </Pressable>
            </View>
          </View>

          <View style={styles.panel}>
            <View style={styles.outputHeader}>
              <Text style={styles.outputTitle}>Gebärden-Sequenz</Text>
            </View>

            {state.status === 'success' && state.result.signs.length > 0 ? (
              <SignStage signs={state.result.signs} />
            ) : (
              <View style={styles.emptyState}>
                {state.status === 'error' ? (
                  <Text style={styles.errorText}>{state.message}</Text>
                ) : isLoading ? (
                  <Text style={styles.emptyText}>Übersetze …</Text>
                ) : (
                  <Text style={styles.emptyText}>
                    Noch keine Nachricht gesendet. Gib oben einen Text ein und tippe auf{' '}
                    <Text style={styles.emptyBold}>Übersetzen</Text>.
                  </Text>
                )}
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
  label: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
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
  outputHeader: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  outputTitle: {
    color: '#f1f5f9',
    fontSize: 17,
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
  errorText: {
    color: '#f87171',
    fontSize: 14,
    textAlign: 'center',
  },
});
