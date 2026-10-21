import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/useAuthStore';
import { setAuthToken } from '../api/axiosInstance';
import { disconnectSocket } from '../services/websocketService';
import { ImageUploader } from '../components/common/ImageUploader';
import { updateProfile } from '../services/authService';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';
import { showAlert, confirmAlert } from '../utils/alert';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollViewContent: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: {
    fontSize: Typography.xxl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
  },
  profileImageContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  profileName: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.sm,
  },
  profileEmail: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  formContainer: {
    marginBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    ...Shadow.sm,
  },
  fieldContainer: {
    marginBottom: Spacing.md,
  },
  fieldLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.semibold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
  },
  textInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.base,
    color: Colors.textPrimary,
  },
  textInputEditable: {
    backgroundColor: Colors.surface,
  },
  textInputReadOnly: {
    backgroundColor: Colors.gray100,
  },
  notificationSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.md,
    marginTop: Spacing.md,
  },
  notificationTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  notificationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  notificationLabel: {
    fontSize: Typography.base,
    color: Colors.textPrimary,
  },
  actionsContainer: {
    marginTop: Spacing.lg,
  },
  primaryButton: {
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.sm + 2,
    alignItems: 'center',
    marginBottom: Spacing.sm,
    ...Shadow.md,
  },
  primaryButtonActive: {
    backgroundColor: Colors.primary,
  },
  primaryButtonLoading: {
    backgroundColor: Colors.primaryLight,
  },
  secondaryButton: {
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  buttonText: {
    color: Colors.textInverse,
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
  },
  secondaryButtonText: {
    color: Colors.textPrimary,
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
  },
  logoutButton: {
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.sm + 2,
    alignItems: 'center',
    marginTop: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  logoutText: {
    color: Colors.errorDark,
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
  },
});

export const ProfileScreen: React.FC = () => {
  const { user, setUser, logout } = useAuthStore();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    displayName: user?.displayName || '',
    phone: user?.phone || '',
    profileImageUrl: user?.profileImageUrl || '',
  });
  const [prefs, setPrefs] = useState({
    sms: user?.notificationPrefs?.sms ?? true,
    email: user?.notificationPrefs?.email ?? true,
  });

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const updated = await updateProfile({
        displayName: form.displayName,
        phone: form.phone,
        profileImageUrl: form.profileImageUrl,
        notificationPrefs: prefs,
      });
      setUser({ ...user, ...updated });
      setEditing(false);
    } catch (err) {
      showAlert('Failed to update', 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollViewContent}>
        <Text style={styles.title}>Profile</Text>

        {/* Profile Image */}
        <View style={styles.profileImageContainer}>
          <ImageUploader
            type="profile"
            onUploaded={(url) => setForm((f) => ({ ...f, profileImageUrl: url }))}
            size={100}
          />
          <Text style={styles.profileName}>{user?.displayName ?? 'Farmer'}</Text>
          <Text style={styles.profileEmail}>{user?.email ?? ''}</Text>
        </View>

        {/* Fields */}
        <View style={styles.formContainer}>
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>Display Name</Text>
            <TextInput
              value={form.displayName}
              onChangeText={(v) => setForm((f) => ({ ...f, displayName: v }))}
              editable={editing}
              style={[
                styles.textInput,
                editing ? styles.textInputEditable : styles.textInputReadOnly
              ]}
            />
          </View>

          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>Phone</Text>
            <TextInput
              value={form.phone}
              onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
              editable={editing}
              keyboardType="phone-pad"
              style={[
                styles.textInput,
                editing ? styles.textInputEditable : styles.textInputReadOnly
              ]}
            />
          </View>

          {/* Notification Preferences */}
          {editing && (
            <View style={styles.notificationSection}>
              <Text style={styles.notificationTitle}>Notifications</Text>
              <View style={styles.notificationItem}>
                <Text style={styles.notificationLabel}>SMS Alerts</Text>
                <Switch
                  value={prefs.sms}
                  onValueChange={(v) => setPrefs((p) => ({ ...p, sms: v }))}
                  trackColor={{ false: Colors.gray300, true: Colors.primary + '80' }}
                  thumbColor={prefs.sms ? Colors.primary : Colors.gray400}
                />
              </View>
              <View style={styles.notificationItem}>
                <Text style={styles.notificationLabel}>Email Alerts</Text>
                <Switch
                  value={prefs.email}
                  onValueChange={(v) => setPrefs((p) => ({ ...p, email: v }))}
                  trackColor={{ false: Colors.gray300, true: Colors.primary + '80' }}
                  thumbColor={prefs.email ? Colors.primary : Colors.gray400}
                />
              </View>
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actionsContainer}>
          {editing ? (
            <>
              <TouchableOpacity
                onPress={handleSave}
                disabled={loading}
                style={[
                  styles.primaryButton,
                  loading ? styles.primaryButtonLoading : styles.primaryButtonActive
                ]}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.textInverse} />
                ) : (
                  <Text style={styles.buttonText}>Save</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEditing(false)}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              onPress={() => setEditing(true)}
              style={[styles.primaryButton, styles.primaryButtonActive]}
            >
              <Text style={styles.buttonText}>Edit Profile</Text>
            </TouchableOpacity>
          )}

          {/* Logout */}
          <TouchableOpacity
            onPress={() => {
              confirmAlert(
                'Logout',
                'Are you sure you want to log out?',
                () => {
                  setAuthToken(null);
                  disconnectSocket();
                  logout();
                },
                'Logout'
              );
            }}
            style={styles.logoutButton}
            activeOpacity={0.8}
          >
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};
