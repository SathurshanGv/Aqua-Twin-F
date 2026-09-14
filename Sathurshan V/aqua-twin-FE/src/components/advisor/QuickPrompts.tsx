import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Colors } from '../../constants/colors';

interface QuickPromptsProps {
  onSelect: (prompt: string) => void;
}

const PROMPTS = [
  'Why is my pH dropping?',
  'What happens if I overfeed?',
  'How do I increase dissolved oxygen?',
  'Is my ammonia level safe?',
  'Best temperature for tilapia?',
];

export const QuickPrompts: React.FC<QuickPromptsProps> = ({ onSelect }) => {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: Colors.gray[800], marginBottom: 12 }}>
        Quick Questions
      </Text>
      {PROMPTS.map((prompt) => (
        <TouchableOpacity
          key={prompt}
          onPress={() => onSelect(prompt)}
          activeOpacity={0.7}
          style={{
            backgroundColor: Colors.bg,
            borderRadius: 12,
            paddingVertical: 12,
            paddingHorizontal: 16,
            marginBottom: 8,
            borderWidth: 1,
            borderColor: Colors.primary + '20',
          }}
        >
          <Text style={{ fontSize: 14, color: Colors.primary, fontWeight: '500' }}>{prompt}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};
