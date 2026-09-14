import React from 'react';
import { View, Text } from 'react-native';
import type { Message } from '../../types';
import { Colors } from '../../constants/colors';

interface MessageBubbleProps {
  message: Message;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === 'user';

  return (
    <View
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '80%',
        marginBottom: 12,
      }}
    >
      <View
        style={{
          backgroundColor: isUser ? Colors.primary : Colors.gray[100],
          borderRadius: 16,
          borderBottomRightRadius: isUser ? 4 : 16,
          borderBottomLeftRadius: isUser ? 16 : 4,
          padding: 12,
        }}
      >
        <Text
          style={{
            color: isUser ? Colors.white : Colors.gray[800],
            fontSize: 14,
            lineHeight: 20,
          }}
        >
          {message.content}
        </Text>
      </View>
      <Text
        style={{
          fontSize: 10,
          color: Colors.gray[400],
          marginTop: 4,
          alignSelf: isUser ? 'flex-end' : 'flex-start',
        }}
      >
        {new Date(message.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}
      </Text>
    </View>
  );
};
