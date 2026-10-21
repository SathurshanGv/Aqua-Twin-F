import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { useAdvisorStore } from '../../store/useAdvisorStore';
import type { ChatSession } from '../../types';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../../constants/theme';
import { relativeTime } from '../../utils/helpers';

interface SessionHistoryListProps {
  onSelectSession: () => void;
  onNewChat: () => void;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  list: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  sessionCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  sessionCardActive: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  sessionTitle: {
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
    flex: 1,
    marginRight: Spacing.sm,
  },
  sessionTime: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
  },
  sessionPreview: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sessionCount: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginRight: Spacing.sm,
  },
  sessionSpecies: {
    fontSize: Typography.xs,
    color: Colors.primary,
    fontWeight: Typography.medium,
    textTransform: 'capitalize',
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  newChatButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    ...Shadow.md,
  },
  newChatText: {
    color: Colors.white,
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
  },
});

export const SessionHistoryList: React.FC<SessionHistoryListProps> = ({ onSelectSession, onNewChat }) => {
  const { sessions, activeSessionId } = useAdvisorStore();

  const handleSelect = async (sessionId: string) => {
    await useAdvisorStore.getState().switchSession(sessionId);
    onSelectSession();
  };

  const handleDelete = (sessionId: string, title: string) => {
    Alert.alert(
      'Delete Chat',
      `Delete "${title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => useAdvisorStore.getState().deleteSession(sessionId),
        },
      ]
    );
  };

  if (sessions.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyIcon}>🤖</Text>
        <Text style={styles.emptyTitle}>No conversations yet</Text>
        <Text style={styles.emptyText}>
          Start a new chat to get AI-powered aquaculture advice tailored to your pond.
        </Text>
        <TouchableOpacity onPress={onNewChat} style={styles.newChatButton}>
          <Text style={styles.newChatText}>+ Start New Chat</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.list}>
        {sessions.map((session) => {
          const isActive = session.sessionId === activeSessionId;
          const lastMessage = session.messages[session.messages.length - 1];
          const preview = lastMessage
            ? lastMessage.content.slice(0, 80) + (lastMessage.content.length > 80 ? '...' : '')
            : 'No messages';

          return (
            <TouchableOpacity
              key={session.sessionId}
              onPress={() => handleSelect(session.sessionId)}
              onLongPress={() => handleDelete(session.sessionId, session.title)}
              style={[styles.sessionCard, isActive && styles.sessionCardActive]}
              activeOpacity={0.7}
            >
              <View style={styles.sessionHeader}>
                <Text style={styles.sessionTitle} numberOfLines={1}>
                  {session.title}
                </Text>
                <Text style={styles.sessionTime}>
                  {relativeTime(session.updatedAt)}
                </Text>
              </View>
              <Text style={styles.sessionPreview} numberOfLines={2}>
                {preview}
              </Text>
              <View style={styles.sessionMeta}>
                <Text style={styles.sessionCount}>
                  {session.messages.length} message{session.messages.length !== 1 ? 's' : ''}
                </Text>
                {session.speciesKey && (
                  <Text style={styles.sessionSpecies}>{session.speciesKey}</Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};
