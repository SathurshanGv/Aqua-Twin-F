import React, { useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, PanResponder, LayoutChangeEvent } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../../constants/theme';

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  label: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.medium,
  },
  valueBadge: {
    minWidth: 64,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.infoLight,
    alignItems: 'center',
  },
  valueText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.infoDark,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  btn: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnText: {
    fontSize: 20,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  track: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.gray200,
    borderRadius: BorderRadius.full,
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
  },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.surface,
    borderWidth: 3,
    borderColor: Colors.primary,
    top: -8,
    marginLeft: -11,
    ...Shadow.sm,
  },
});

interface ParamSliderProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  decimals?: number;
}

/** Unipolar slider — absolute value across [min..max], fill grows left→right. */
export const ParamSlider: React.FC<ParamSliderProps> = ({
  label, value, onChange, min, max, step = 1, unit = '', decimals = 1,
}) => {
  const trackWidthRef = useRef(0);

  const dec = useCallback(() => onChange(Math.max(min, +(value - step).toFixed(decimals + 1))), [value, step, min, onChange, decimals]);
  const inc = useCallback(() => onChange(Math.min(max, +(value + step).toFixed(decimals + 1))), [value, step, max, onChange, decimals]);

  const thumbPct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  const updateFromX = useCallback((x: number) => {
    const w = trackWidthRef.current;
    if (w <= 0) return;
    const pct = Math.max(0, Math.min(100, (x / w) * 100));
    const raw = min + (pct / 100) * (max - min);
    const snapped = Math.round(raw / step) * step;
    const clamped = Math.max(min, Math.min(max, +snapped.toFixed(decimals + 1)));
    if (clamped !== value) onChange(clamped);
  }, [min, max, step, value, onChange, decimals]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => updateFromX(evt.nativeEvent.locationX),
      onPanResponderMove: (evt) => updateFromX(evt.nativeEvent.locationX),
    })
  ).current;

  const onTrackLayout = (e: LayoutChangeEvent) => {
    trackWidthRef.current = e.nativeEvent.layout.width;
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.valueBadge}>
          <Text style={styles.valueText}>
            {value.toFixed(decimals)}{unit}
          </Text>
        </View>
      </View>
      <View style={styles.controls}>
        <TouchableOpacity onPress={dec} style={styles.btn} activeOpacity={0.7}>
          <Text style={styles.btnText}>−</Text>
        </TouchableOpacity>
        <View
          style={styles.track}
          onLayout={onTrackLayout}
          {...panResponder.panHandlers}
        >
          <View style={[styles.trackFill, { width: `${thumbPct}%` } as any]} />
          <View style={[styles.thumb, { left: `${thumbPct}%` } as any]} />
        </View>
        <TouchableOpacity onPress={inc} style={styles.btn} activeOpacity={0.7}>
          <Text style={styles.btnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
