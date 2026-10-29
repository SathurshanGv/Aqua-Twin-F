import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Card } from '../common/Card';
import { fetchPondProfile, recordTanTest } from '../../services/pondProfileService';
import { showAlert } from '../../utils/alert';
import { Colors, Typography, BorderRadius, Spacing } from '../../constants/theme';

// Beyond this age the TAN value is considered stale — fish load grows and
// ammonia mineralization shifts, so the derived NH3 estimate drifts low.
const TAN_STALE_DAYS = 14;

interface TanTestCardProps {
  farmId: string;
  pondId: string;
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: Typography.xs,
    fontWeight: Typography.medium,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  staleBadge: {
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  staleBadgeText: {
    fontSize: 10,
    fontWeight: Typography.bold,
    color: Colors.warningDark,
  },
  hint: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginTop: 6,
    lineHeight: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.base,
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
  },
  unit: {
    fontSize: Typography.sm,
    color: Colors.textTertiary,
    marginLeft: Spacing.xs,
    marginRight: Spacing.sm,
  },
  saveButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  saveButtonText: {
    color: Colors.textInverse,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
  },
  meta: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginTop: 8,
  },
});

export const TanTestCard: React.FC<TanTestCardProps> = ({ farmId, pondId }) => {
  const [tanText, setTanText] = useState('');
  const [testedAt, setTestedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPondProfile(farmId, pondId)
      .then((profile) => {
        if (profile?.tanTest?.tanMgL !== undefined) {
          setTanText(String(profile.tanTest.tanMgL));
          setTestedAt(profile.tanTest.testedAt ?? null);
        }
      })
      .catch(() => {});
  }, [farmId, pondId]);

  const daysAgo = testedAt
    ? Math.floor((Date.now() - new Date(testedAt).getTime()) / 86_400_000)
    : null;
  const isStale = daysAgo !== null && daysAgo > TAN_STALE_DAYS;

  const onSave = async () => {
    const tanMgL = parseFloat(tanText);
    if (!Number.isFinite(tanMgL) || tanMgL < 0 || tanMgL > 100) {
      showAlert('Invalid value', 'Enter a TAN reading between 0 and 100 mg/L.');
      return;
    }
    setSaving(true);
    try {
      const profile = await recordTanTest(farmId, pondId, tanMgL);
      setTestedAt(profile?.tanTest?.testedAt ?? new Date().toISOString());
      showAlert('Test recorded', 'Toxic ammonia will update on the next reading.');
    } catch {
      showAlert('Save failed', 'Could not record the ammonia test. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>Weekly Ammonia Test (TAN)</Text>
        {isStale && (
          <View style={styles.staleBadge}>
            <Text style={styles.staleBadgeText}>STALE</Text>
          </View>
        )}
      </View>

      <Text style={styles.hint}>
        Dip a test strip and enter total ammonia (TAN). Toxic NH3 is then estimated
        from live pH &amp; temperature between tests.
      </Text>

      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={tanText}
          onChangeText={setTanText}
          placeholder="e.g. 0.5"
          placeholderTextColor={Colors.textTertiary}
          keyboardType="decimal-pad"
        />
        <Text style={styles.unit}>mg/L</Text>
        <TouchableOpacity style={styles.saveButton} onPress={onSave} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color={Colors.textInverse} />
          ) : (
            <Text style={styles.saveButtonText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.meta}>
        {daysAgo === null
          ? 'No test logged — the Toxic NH3 card will show "no data" until you do.'
          : isStale
            ? `Tested ${daysAgo}d ago — retest recommended (loading estimate may drift low).`
            : `Tested ${daysAgo}d ago.`}
      </Text>
    </Card>
  );
};
