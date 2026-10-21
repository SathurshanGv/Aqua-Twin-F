import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MOCK_AUTH } from '@env';
import { login, register } from '../services/authService';
import { useAuthStore } from '../store/useAuthStore';

const mockAuthOn = MOCK_AUTH === 'true' || MOCK_AUTH === true;

export const AuthScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setUser } = useAuthStore();

  const validate = () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return false;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return false;
    }
    setError(null);
    return true;
  };

  const handleAuth = async () => {
    if (!validate()) return;

    setLoading(true);
    setError(null);

    try {
      const appUser = isLogin
        ? await login(email.trim(), password)
        : await register(email.trim(), password, displayName.trim() || undefined, phone.trim() || undefined);
      setUser(appUser);
    } catch (err: any) {
      const msg = err?.message || err?.response?.data?.error || 'Authentication failed. Please try again.';
      setError(msg || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#F0F9FF',
    },
    keyboardView: {
      flex: 1,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    header: {
      marginBottom: 32,
    },
    title: {
      fontSize: 36,
      fontWeight: 'bold',
      textAlign: 'center',
      color: '#111827',
      marginBottom: 8,
    },
    subtitle: {
      textAlign: 'center',
      color: '#6B7280',
    },
    inputContainer: {
      marginBottom: 12,
    },
    label: {
      fontSize: 12,
      fontWeight: '500',
      color: '#6B7280',
      marginBottom: 6,
      textTransform: 'uppercase',
    },
    input: {
      borderWidth: 1,
      borderColor: '#E5E7EB',
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: '#F9FAFB',
      fontSize: 15,
      color: '#1F2937',
    },
    submitButton: {
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 24,
    },
    submitButtonActive: {
      backgroundColor: '#0EA5E9',
    },
    submitButtonLoading: {
      backgroundColor: '#7DD3FC',
    },
    submitButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '600',
    },
    toggleText: {
      textAlign: 'center',
      marginTop: 16,
      color: '#6B7280',
    },
    toggleLink: {
      color: '#0EA5E9',
      fontWeight: '600',
    },
    errorBox: {
      backgroundColor: '#FEE2E2',
      borderWidth: 1,
      borderColor: '#FECACA',
      borderRadius: 8,
      padding: 12,
      marginBottom: 16,
    },
    errorText: {
      color: '#991B1B',
      fontSize: 14,
      textAlign: 'center',
    },
    hintBox: {
      backgroundColor: '#E0F2FE',
      borderWidth: 1,
      borderColor: '#BAE6FD',
      borderRadius: 8,
      padding: 10,
      marginBottom: 16,
    },
    hintText: {
      color: '#075985',
      fontSize: 12,
      textAlign: 'center',
      fontWeight: '500',
    },
  });

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>AquaTwin</Text>
            <Text style={styles.subtitle}>
              {isLogin ? 'Welcome back!' : 'Create your account'}
            </Text>
          </View>
          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {mockAuthOn && (
            <View style={styles.hintBox}>
              <Text style={styles.hintText}>Demo login</Text>
              <Text style={styles.hintText}>farmer@aquatwin.com / aqua123</Text>
            </View>
          )}

          {/* Email */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="farmer@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!loading}
              style={styles.input}
            />
          </View>

          {/* Password */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              secureTextEntry
              editable={!loading}
              style={styles.input}
            />
          </View>

          {!isLogin && (
            <>
              {/* Display Name */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Display Name</Text>
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Your name"
                  autoCapitalize="words"
                  editable={!loading}
                  style={styles.input}
                />
              </View>

              {/* Phone */}
              <View style={[styles.inputContainer, { marginBottom: 20 }]}>
                <Text style={styles.label}>Phone (optional)</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+91 98765 43210"
                  keyboardType="phone-pad"
                  editable={!loading}
                  style={styles.input}
                />
              </View>
            </>
          )}

          {/* Submit */}
          <TouchableOpacity
            onPress={handleAuth}
            disabled={loading}
            activeOpacity={0.8}
            style={[styles.submitButton, loading ? styles.submitButtonLoading : styles.submitButtonActive]}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitButtonText}>
                {isLogin ? 'Sign In' : 'Sign Up'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Toggle — hidden in demo mode (sign-up disabled) */}
        {!mockAuthOn && (
        <TouchableOpacity
          onPress={() => {
            setIsLogin(!isLogin);
            setError(null);
          }}
          style={{ alignItems: 'center', marginTop: 20 }}
        >
          <Text style={styles.toggleText}>
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <Text style={styles.toggleLink}>
              {isLogin ? 'Sign Up' : 'Sign In'}
            </Text>
          </Text>
        </TouchableOpacity>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
