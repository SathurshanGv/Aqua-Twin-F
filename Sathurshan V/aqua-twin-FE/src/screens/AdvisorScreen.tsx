import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatInterface } from '../components/advisor/ChatInterface';
import { SessionHistoryList } from '../components/advisor/SessionHistoryList';
import { useAdvisorStore } from '../store/useAdvisorStore';
import { usePondStore } from '../store/usePondStore';
import { useScenarioStore } from '../store/useScenarioStore';
import { getAdvisorAdviceWithState } from '../services/geminiService';
import { calculateOverallRisk } from '../utils/calculations';
import { Colors, Spacing, Typography, Shadow } from '../constants/theme';
import { generateId } from '../utils/helpers';

type AdvisorView = 'chat' | 'history';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: Spacing.sm,
    padding: Spacing.xs,
  },
  backIcon: {
    fontSize: Typography.xl,
    color: Colors.primary,
    fontWeight: Typography.bold,
  },
  title: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  newChatButton: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  newChatText: {
    color: Colors.white,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
  },
});

export const AdvisorScreen: React.FC = () => {
  const { currentPond } = usePondStore();
  const [view, setView] = useState<AdvisorView>('chat');
  const { sessions, activeSessionId } = useAdvisorStore();

  // Load saved sessions on mount
  useEffect(() => {
    useAdvisorStore.getState().loadAllSessions();
  }, []);

  // If no sessions exist and no active session, show history (empty state) first
  useEffect(() => {
    if (sessions.length === 0 && !activeSessionId) {
      setView('history');
    } else {
      setView('chat');
    }
  }, [sessions.length, activeSessionId]);

  const handleNewChat = () => {
    useAdvisorStore.getState().startNewChat();
    setView('chat');
  };

  const handleBackToHistory = () => {
    // Save current session before going back
    useAdvisorStore.getState().saveCurrentSession();
    setView('history');
  };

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

        // Send conversation history (last 6 messages) for multi-turn context
        const { messages } = useAdvisorStore.getState();
        const conversationHistory = messages.slice(-6).map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

        // Send the Dashboard-selected species for species-aware advice
        const speciesKey = usePondStore.getState().selectedSpeciesId ?? 'tilapia';

        // Send last scenario context if available
        const { lastAdjustmentsText, lastDuration, predictionResult } = useScenarioStore.getState();
        const scenarioContext = predictionResult && lastAdjustmentsText
          ? {
              adjustments: lastAdjustmentsText,
              predictedRisk: predictionResult?.riskLevel ?? 'unknown',
              duration: lastDuration ?? 24,
            }
          : undefined;

        response = await getAdvisorAdviceWithState(enrichedState, text, {
          speciesKey,
          conversationHistory,
          scenarioContext,
        });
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

      const assistantMessage = {
        id: generateId(),
        role: 'assistant' as const,
        content: response.advice,
        timestamp: new Date().toISOString(),
      };

      useAdvisorStore.getState().addMessage(assistantMessage);

      // Save to session
      const { messages, activeSessionId } = useAdvisorStore.getState();
      if (!activeSessionId) {
        // First message — create a new session
        await useAdvisorStore.getState().createSession(messages[0], usePondStore.getState().selectedSpeciesId);
      } else {
        await useAdvisorStore.getState().saveCurrentSession();
      }
    } finally {
      useAdvisorStore.getState().setIsTyping(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {view === 'chat' && sessions.length > 0 && (
            <TouchableOpacity onPress={handleBackToHistory} style={styles.backButton}>
              <Text style={styles.backIcon}>←</Text>
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.title}>
              {view === 'history' ? 'Chat History' : 'AI Advisor'}
            </Text>
            <Text style={styles.subtitle}>
              {view === 'history'
                ? `${sessions.length} conversation${sessions.length !== 1 ? 's' : ''}`
                : 'Ask anything about your pond'}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleNewChat} style={styles.newChatButton}>
            <Text style={styles.newChatText}>+ New</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      {view === 'history' ? (
        <SessionHistoryList
          onSelectSession={() => setView('chat')}
          onNewChat={handleNewChat}
        />
      ) : (
        <ChatInterface onSendMessage={handleSendMessage} />
      )}
    </SafeAreaView>
  );
};
