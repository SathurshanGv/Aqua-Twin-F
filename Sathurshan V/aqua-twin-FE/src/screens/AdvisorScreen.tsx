import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatInterface } from '../components/advisor/ChatInterface';
import { useAdvisorStore } from '../store/useAdvisorStore';
import { usePondStore } from '../store/usePondStore';
import { getAdvisorAdviceWithState } from '../services/geminiService';
import { calculateOverallRisk } from '../utils/calculations';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';
import { generateId } from '../utils/helpers';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  title: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
});

export const AdvisorScreen: React.FC = () => {
  const { currentPond } = usePondStore();

  const handleSendMessage = async (text: string) => {
    useAdvisorStore.getState().setIsTyping(true);

    try {
      let response;
      if (currentPond) {
        const risk = calculateOverallRisk(currentPond);
        const enrichedState = {
          ...currentPond,
          riskLevel: risk,
        };
        response = await getAdvisorAdviceWithState(enrichedState, text);
      } else {
        // Fallback: call Gemini directly with context
        const { askGemini } = await import('../api/gemini');
        const advice = await askGemini(
          `You are an aquaculture advisor. A farmer asks: "${text}". Provide concise, actionable advice for small-scale fish farmers. Keep it under 150 words.`
        );
        response = {
          advice,
          riskLevel: 'low' as const,
          actionItems: [],
          confidence: 0.8,
        };
      }

      useAdvisorStore.getState().addMessage({
        id: generateId(),
        role: 'assistant',
        content: response.advice,
        timestamp: new Date().toISOString(),
      });
    } finally {
      useAdvisorStore.getState().setIsTyping(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>
          AI Advisor
        </Text>
        <Text style={styles.subtitle}>
          Ask anything about your pond
        </Text>
      </View>
      <ChatInterface onSendMessage={handleSendMessage} />
    </SafeAreaView>
  );
};
