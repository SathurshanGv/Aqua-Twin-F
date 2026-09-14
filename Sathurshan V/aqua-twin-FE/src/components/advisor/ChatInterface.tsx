import React, { useState, useRef } from 'react';
import {
  View,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Text,
} from 'react-native';
import { useAdvisorStore } from '../../store/useAdvisorStore';
import { MessageBubble } from './MessageBubble';
import { QuickPrompts } from './QuickPrompts';
import { Colors } from '../../constants/colors';
import { generateId } from '../../utils/helpers';

interface ChatInterfaceProps {
  onSendMessage: (text: string) => Promise<void>;
}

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
      style={{ flex: 1 }}
    >
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16 }}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 && (
          <QuickPrompts
            onSelect={(prompt) => {
              setInput(prompt);
            }}
          />
        )}
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        {isTyping && (
          <View style={{ padding: 12 }}>
            <Text style={{ color: Colors.gray[400], fontSize: 13 }}>Advisor is typing...</Text>
          </View>
        )}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderTopWidth: 1,
          borderTopColor: Colors.gray[200],
          backgroundColor: Colors.white,
        }}
      >
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask the advisor..."
          placeholderTextColor={Colors.gray[400]}
          multiline
          style={{
            flex: 1,
            maxHeight: 100,
            backgroundColor: Colors.gray[100],
            borderRadius: 20,
            paddingHorizontal: 16,
            paddingVertical: 10,
            fontSize: 15,
            color: Colors.gray[800],
          }}
        />
        <TouchableOpacity
          onPress={handleSend}
          disabled={!input.trim()}
          style={{
            marginLeft: 8,
            backgroundColor: input.trim() ? Colors.primary : Colors.gray[300],
            borderRadius: 20,
            paddingHorizontal: 16,
            paddingVertical: 10,
          }}
        >
          <Text style={{ color: Colors.white, fontWeight: '600' }}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};
