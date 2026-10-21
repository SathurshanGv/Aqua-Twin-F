import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SPECIES, type SpeciesConfig } from '../../constants/aquavoltSpecies';
import { Colors, Typography, Spacing, BorderRadius } from '../../constants/theme';

interface SpeciesPickerProps {
  selectedId: string;
  onSelect: (species: SpeciesConfig) => void;
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.infoLight,
    borderWidth: 1,
    borderColor: Colors.info,
  },
  chipEmoji: { fontSize: 14, marginRight: 5 },
  chipText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semibold,
    color: Colors.infoDark,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modal: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    maxHeight: '70%',
    padding: Spacing.md,
  },
  modalTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.md,
  },
  rowSelected: { backgroundColor: Colors.infoLight },
  rowEmoji: { fontSize: 22, marginRight: 10 },
  rowBody: { flex: 1 },
  rowName: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  rowScientific: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    fontStyle: 'italic',
  },
  check: { fontSize: 14, color: Colors.infoDark, fontWeight: Typography.bold },
});

export const SpeciesPicker: React.FC<SpeciesPickerProps> = ({ selectedId, onSelect }) => {
  const [open, setOpen] = useState(false);
  const selected = SPECIES.find((s) => s.id === selectedId) ?? SPECIES[0];

  return (
    <>
      <TouchableOpacity style={styles.chip} onPress={() => setOpen(true)}>
        <Text style={styles.chipEmoji}>{selected.emoji}</Text>
        <Text style={styles.chipText}>{selected.name} ▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Select Species</Text>
            <ScrollView>
              {SPECIES.map((s) => {
                const active = s.id === selectedId;
                return (
                  <TouchableOpacity
                    key={s.id}
                    style={[styles.row, active && styles.rowSelected]}
                    onPress={() => {
                      onSelect(s);
                      setOpen(false);
                    }}
                  >
                    <Text style={styles.rowEmoji}>{s.emoji}</Text>
                    <View style={styles.rowBody}>
                      <Text style={styles.rowName}>{s.name}</Text>
                      <Text style={styles.rowScientific}>{s.scientificName}</Text>
                    </View>
                    {active && <Text style={styles.check}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};
