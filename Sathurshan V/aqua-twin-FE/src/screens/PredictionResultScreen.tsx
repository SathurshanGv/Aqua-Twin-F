import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { PredictionResult } from '../components/scenario/PredictionResult';
import { ActionPlanCard } from '../components/scenario/ActionPlanCard';
import { getScenarioPlan } from '../services/geminiService';
import { usePondStore } from '../store/usePondStore';
import { useScenarioStore } from '../store/useScenarioStore';
import { useAdvisorStore } from '../store/useAdvisorStore';
import { generateId } from '../utils/helpers';
import { showAlert } from '../utils/alert';
import type { AdvisorResponse } from '../types';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PredictionResult'>;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    ...Shadow.sm,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  backBtnText: {
    fontSize: Typography.lg,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  headerTitleBlock: { flex: 1 },
  headerTitle: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginTop: 1,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  runAgainBtn: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    ...Shadow.md,
  },
  runAgainText: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.textInverse,
  },
  planBtn: {
    marginTop: Spacing.md,
    backgroundColor: Colors.infoLight,
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  planBtnDisabled: { opacity: 0.6 },
  planBtnText: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.infoDark,
  },
});

export const PredictionResultScreen: React.FC<Props> = ({ navigation, route }) => {
  const { result, stationLabel } = route.params;
  const [plan, setPlan] = useState<AdvisorResponse | null>(null);
  const [planLoading, setPlanLoading] = useState(false);

  // Pushes the generated plan into the Advisor chat so it appears there too.
  const pushPlanToChat = async (adjustments: string, duration: number, advice: string) => {
    const store = useAdvisorStore.getState();
    const speciesKey = usePondStore.getState().selectedSpeciesId;
    const userMsg = {
      id: generateId(),
      role: 'user' as const,
      content: `Ran what-if scenario: ${adjustments} over ${duration}h on ${stationLabel ?? 'pond'} — generate an action plan`,
      timestamp: new Date().toISOString(),
    };
    const assistantMsg = {
      id: generateId(),
      role: 'assistant' as const,
      content: `**Scenario Master Plan — ${stationLabel ?? 'Pond'}**\n${advice}`,
      timestamp: new Date().toISOString(),
    };
    try {
      if (!store.activeSessionId) {
        store.addMessage(userMsg);
        store.addMessage(assistantMsg);
        await store.createSession(userMsg, speciesKey);
      } else {
        store.addMessage(userMsg);
        store.addMessage(assistantMsg);
        await store.saveCurrentSession();
      }
    } catch {
      // Chat persistence is best-effort — the inline card already shows the plan.
    }
  };

  const handleGetPlan = async () => {
    const { currentPond, selectedSpeciesId } = usePondStore.getState();
    const { lastAdjustmentsText, lastDuration } = useScenarioStore.getState();
    if (!currentPond) {
      showAlert('No Data', 'Pond state unavailable — try again once readings load.');
      return;
    }
    const adjustments = lastAdjustmentsText ?? 'Custom adjustments';
    const duration = lastDuration ?? 24;

    setPlanLoading(true);
    try {
      const response = await getScenarioPlan(
        currentPond,
        result,
        adjustments,
        duration,
        result.speciesKey ?? selectedSpeciesId,
      );
      setPlan(response);
      await pushPlanToChat(adjustments, duration, response.advice);
    } catch (err) {
      showAlert('Plan Failed', (err as Error).message ?? 'Could not generate plan');
    } finally {
      setPlanLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <Text style={styles.backBtnText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerTitleBlock}>
          <Text style={styles.headerTitle}>Prediction Result</Text>
          {stationLabel ? (
            <Text style={styles.headerSubtitle}>{stationLabel}</Text>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <PredictionResult result={result} />

        {!plan && (
          <TouchableOpacity
            style={[styles.planBtn, planLoading && styles.planBtnDisabled]}
            onPress={handleGetPlan}
            disabled={planLoading}
            activeOpacity={0.85}
          >
            <Text style={styles.planBtnText}>
              {planLoading ? 'Consulting Gemini…' : '✨ Get AI Action Plan'}
            </Text>
          </TouchableOpacity>
        )}

        {plan && <ActionPlanCard plan={plan} />}

        <TouchableOpacity
          style={styles.runAgainBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.85}
        >
          <Text style={styles.runAgainText}>← Run Another Scenario</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};
