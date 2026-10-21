import React from 'react';
import { View, Text } from 'react-native';
import type { Message } from '../../types';
import { Colors } from '../../constants/colors';
import { renderMarkdown } from '../../utils/markdownParser';

interface MessageBubbleProps {
  message: Message;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === 'user';

  return (
    <View
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '78%',
        marginBottom: 12,
      }}
    >
      <View
        style={{
          backgroundColor: isUser ? Colors.primary : Colors.gray[100],
          borderRadius: 16,
          borderBottomRightRadius: isUser ? 4 : 16,
          borderBottomLeftRadius: isUser ? 16 : 4,
          padding: 14,
        }}
      >
        {isUser ? (
          <Text
            style={{
              color: Colors.white,
              fontSize: 14,
              lineHeight: 20,
            }}
          >
            {message.content}
          </Text>
        ) : (
          <View>{renderMarkdown(message.content)}</View>
        )}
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
