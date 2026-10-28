import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MOCK_AUTH } from '@env';
import { login, register } from '../services/authService';
import { useAuthStore } from '../store/useAuthStore';
import { Colors, Shadow } from '../constants/theme';

const mockAuthOn = MOCK_AUTH === 'true' || MOCK_AUTH === true;

const DEMO_EMAIL = 'farmer@aquatwin.com';
const DEMO_PASSWORD = 'aqua123';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  brandRow: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: 'rgba(2, 132, 199, 0.45)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 10,
  },
  logoText: {
    fontSize: 30,
  },
  brandName: {
    fontSize: 30,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.6,
  },
  brandTagline: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
    letterSpacing: 0.2,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 28,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.lg,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 20,
  },
  inputContainer: {
    marginBottom: 14,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textTertiary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    backgroundColor: Colors.gray50,
  },
  inputRowFocused: {
    borderColor: Colors.primary,
    backgroundColor: Colors.surface,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  eyeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  eyeText: {
    fontSize: 15,
    color: Colors.textTertiary,
  },
  submitWrap: {
    borderRadius: 14,
    marginTop: 20,
    shadowColor: 'rgba(2, 132, 199, 0.4)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 18,
    elevation: 8,
  },
  submitButton: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  toggleText: {
    textAlign: 'center',
    marginTop: 20,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  toggleLink: {
    color: Colors.primary,
    fontWeight: '700',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: Colors.errorDark,
    fontSize: 13,
  },
  demoBox: {
    backgroundColor: Colors.infoLight,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  demoTitle: {
    color: Colors.infoDark,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  demoAutofill: {
    backgroundColor: Colors.info,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  demoAutofillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  demoCred: {
    color: Colors.infoDark,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  footer: {
    marginTop: 24,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    color: Colors.textTertiary,
    letterSpacing: 0.4,
  },
});

export const AuthScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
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

  const fillDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  const rowStyle = (field: string) => [
    styles.inputRow,
    focusedField === field && styles.inputRowFocused,
  ];

  return (
    <LinearGradient
      colors={['#E8F4FB', '#F3F7FB', '#EDF5FB']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {/* Brand hero */}
            <View style={styles.brandRow}>
              <LinearGradient colors={['#0EA5E9', '#0284C7']} style={styles.logoRing}>
                <Text style={styles.logoText}>🐟</Text>
              </LinearGradient>
              <Text style={styles.brandName}>AquaTwin</Text>
              <Text style={styles.brandTagline}>Smart aquaculture monitoring</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isLogin ? 'Welcome back' : 'Create account'}</Text>
              <Text style={styles.cardSub}>
                {isLogin ? 'Sign in to monitor your pond in real time' : 'Set up your digital twin'}
              </Text>

              {error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {mockAuthOn && (
                <View style={styles.demoBox}>
                  <View style={styles.demoHeader}>
                    <Text style={styles.demoTitle}>Demo credentials</Text>
                    <TouchableOpacity onPress={fillDemo} activeOpacity={0.8} style={styles.demoAutofill}>
                      <Text style={styles.demoAutofillText}>Autofill</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.demoCred}>{DEMO_EMAIL}</Text>
                  <Text style={styles.demoCred}>{DEMO_PASSWORD}</Text>
                </View>
              )}

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Email</Text>
                <View style={rowStyle('email')}>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="farmer@example.com"
                    placeholderTextColor={Colors.textTertiary}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={!loading}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Password</Text>
                <View style={rowStyle('password')}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter password"
                    placeholderTextColor={Colors.textTertiary}
                    secureTextEntry={!showPassword}
                    editable={!loading}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    style={styles.input}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    style={styles.eyeBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.eyeText}>{showPassword ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {!isLogin && (
                <>
                  <View style={styles.inputContainer}>
                    <Text style={styles.label}>Display Name</Text>
                    <View style={rowStyle('name')}>
                      <TextInput
                        value={displayName}
                        onChangeText={setDisplayName}
                        placeholder="Your name"
                        placeholderTextColor={Colors.textTertiary}
                        autoCapitalize="words"
                        editable={!loading}
                        onFocus={() => setFocusedField('name')}
                        onBlur={() => setFocusedField(null)}
                        style={styles.input}
                      />
                    </View>
                  </View>
                  <View style={styles.inputContainer}>
                    <Text style={styles.label}>Phone (optional)</Text>
                    <View style={rowStyle('phone')}>
                      <TextInput
                        value={phone}
                        onChangeText={setPhone}
                        placeholder="+91 98765 43210"
                        placeholderTextColor={Colors.textTertiary}
                        keyboardType="phone-pad"
                        editable={!loading}
                        onFocus={() => setFocusedField('phone')}
                        onBlur={() => setFocusedField(null)}
                        style={styles.input}
                      />
                    </View>
                  </View>
                </>
              )}

              <View style={styles.submitWrap}>
                <TouchableOpacity
                  onPress={handleAuth}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={loading ? ['#7DD3FC', '#7DD3FC'] : ['#0EA5E9', '#0284C7']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitButton}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.submitButtonText}>
                        {isLogin ? 'Sign In' : 'Sign Up'} →
                      </Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {!mockAuthOn && (
                <TouchableOpacity
                  onPress={() => {
                    setIsLogin(!isLogin);
                    setError(null);
                  }}
                  style={{ alignItems: 'center' }}
                >
                  <Text style={styles.toggleText}>
                    {isLogin ? "Don't have an account? " : 'Already have an account? '}
                    <Text style={styles.toggleLink}>
                      {isLogin ? 'Sign Up' : 'Sign In'}
                    </Text>
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>AQUAVOLT × AQUATWIN DIGITAL TWIN</Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
};
