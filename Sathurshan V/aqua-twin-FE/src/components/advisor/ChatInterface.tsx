import React, { useState, useRef } from 'react';
import {
  View,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';
import { useAdvisorStore } from '../../store/useAdvisorStore';
import { MessageBubble } from './MessageBubble';
import { QuickPrompts } from './QuickPrompts';
import { Colors, Spacing, Typography, BorderRadius } from '../../constants/theme';
import { generateId } from '../../utils/helpers';

interface ChatInterfaceProps {
  onSendMessage: (text: string) => Promise<void>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    padding: Spacing.md,
    flexGrow: 1,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  emptyAvatarText: {
    fontSize: 28,
  },
  emptyTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  typingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.gray100,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  typingText: {
    color: Colors.gray400,
    fontSize: 13,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    backgroundColor: Colors.gray100,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  sendButton: {
    marginLeft: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActive: {
    backgroundColor: Colors.primary,
  },
  sendButtonDisabled: {
    backgroundColor: Colors.gray300,
  },
  sendIcon: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ onSendMessage }) => {
  const { messages, isTyping } = useAdvisorStore();
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const handleSend = async () => {
    if (!input.trim()) return;
    const text = input.trim();
    setInput('');

    useAdvisorStore.getState().addMessage({
      id: generateId(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    });

    try {
      await onSendMessage(text);
    } catch (err: any) {
      useAdvisorStore.getState().addMessage({
        id: generateId(),
        role: 'assistant',
        content: 'Sorry, I could not process your request. Please try again.',
        timestamp: new Date().toISOString(),
      });
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.flex}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 && (
          <View style={styles.emptyWrap}>
            <View style={styles.emptyAvatar}>
              <Text style={styles.emptyAvatarText}>🤖</Text>
            </View>
            <Text style={styles.emptyTitle}>AquaTwin Advisor</Text>
            <Text style={styles.emptySubtitle}>
              Ask me anything about water quality, species health, or pond management.
            </Text>
            <QuickPrompts
              onSelect={(prompt) => {
                setInput(prompt);
              }}
            />
          </View>
        )}
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        {isTyping && (
          <View style={styles.typingBubble}>
            <Text style={styles.typingText}>Advisor is typing...</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.inputBar}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask the advisor..."
          placeholderTextColor={Colors.gray400}
          multiline
          style={styles.input}
        />
        <TouchableOpacity
          onPress={handleSend}
          disabled={!input.trim()}
          style={[
            styles.sendButton,
            input.trim() ? styles.sendButtonActive : styles.sendButtonDisabled,
          ]}
        >
          <Text style={styles.sendIcon}>↑</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};
