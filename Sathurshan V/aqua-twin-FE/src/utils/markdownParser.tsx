import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Colors } from '../constants/colors';

const md = StyleSheet.create({
  paragraph: {
    fontSize: 14,
    lineHeight: 22,
    color: Colors.gray[800],
  },
  bold: {
    fontWeight: 'bold',
  },
  italic: {
    fontStyle: 'italic',
  },
  heading: {
    fontSize: 15,
    fontWeight: 'bold',
    color: Colors.gray[800],
    marginTop: 10,
    marginBottom: 4,
  },
  bulletRow: {
    flexDirection: 'row',
    marginLeft: 4,
    marginBottom: 3,
  },
  bulletDot: {
    color: Colors.primary,
    marginRight: 8,
    fontSize: 14,
    lineHeight: 22,
  },
  bulletText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
    color: Colors.gray[800],
  },
  numberedRow: {
    flexDirection: 'row',
    marginLeft: 4,
    marginBottom: 3,
  },
  numberedIndex: {
    color: Colors.primary,
    marginRight: 8,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '600',
  },
  code: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    backgroundColor: Colors.gray[200],
    paddingHorizontal: 4,
    borderRadius: 4,
    fontSize: 13,
  },
});

interface InlinePart {
  text: string;
  style?: object;
}

function parseInline(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let remaining = text;
  let key = 0;

  while (remaining.length > 0) {
    // Bold: **text**
    const boldMatch = remaining.match(/^\*\*(.+?)\*\*/);
    if (boldMatch) {
      parts.push({ text: boldMatch[1], style: md.bold });
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // Italic: *text* (but not ** which is bold)
    const italicMatch = remaining.match(/^\*([^*]+?)\*/);
    if (italicMatch) {
      parts.push({ text: italicMatch[1], style: md.italic });
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // Inline code: `code`
    const codeMatch = remaining.match(/^`([^`]+?)`/);
    if (codeMatch) {
      parts.push({ text: codeMatch[1], style: md.code });
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    // Plain text up to next special char
    const plainMatch = remaining.match(/^([^*`]+)/);
    if (plainMatch) {
      parts.push({ text: plainMatch[1] });
      remaining = remaining.slice(plainMatch[0].length);
      continue;
    }

    // Single unmatched special char
    parts.push({ text: remaining[0] });
    remaining = remaining.slice(1);
  }

  return parts;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode {
  const parts = parseInline(text);
  return (
    <Text key={keyPrefix} style={md.paragraph}>
      {parts.map((part, i) =>
        part.style ? (
          <Text key={i} style={part.style}>{part.text}</Text>
        ) : (
          part.text
        )
      )}
    </Text>
  );
}

export function renderMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Heading: ### text or ## text
    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      const content = trimmed.replace(/^#{2,3}\s+/, '');
      elements.push(
        <Text key={`h-${i}`} style={md.heading}>
          {parseInline(content).map((p, j) =>
            p.style ? <Text key={j} style={p.style}>{p.text}</Text> : p.text
          )}
        </Text>
      );
      continue;
    }

    // Bullet: * item or - item
    const bulletMatch = trimmed.match(/^[*-]\s+(.+)/);
    if (bulletMatch) {
      elements.push(
        <View key={`b-${i}`} style={md.bulletRow}>
          <Text style={md.bulletDot}>•</Text>
          <Text style={md.bulletText}>
            {parseInline(bulletMatch[1]).map((p, j) =>
              p.style ? <Text key={j} style={p.style}>{p.text}</Text> : p.text
            )}
          </Text>
        </View>
      );
      continue;
    }

    // Numbered: 1. item
    const numberedMatch = trimmed.match(/^(\d+)\.\s+(.+)/);
    if (numberedMatch) {
      elements.push(
        <View key={`n-${i}`} style={md.numberedRow}>
          <Text style={md.numberedIndex}>{numberedMatch[1]}.</Text>
          <Text style={md.bulletText}>
            {parseInline(numberedMatch[2]).map((p, j) =>
              p.style ? <Text key={j} style={p.style}>{p.text}</Text> : p.text
            )}
          </Text>
        </View>
      );
      continue;
    }

    // Empty line → spacer
    if (trimmed === '') {
      elements.push(<View key={`sp-${i}`} style={{ height: 8 }} />);
      continue;
    }

    // Regular paragraph
    elements.push(renderInline(trimmed, `p-${i}`));
  }

  return <View>{elements}</View>;
}
