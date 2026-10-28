import React, { useRef, useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text, View, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { DashboardScreen } from '../screens/DashboardScreen';
import { ScenarioScreen } from '../screens/ScenarioScreen';
import { AdvisorScreen } from '../screens/AdvisorScreen';
import { ProgressScreen } from '../screens/ProgressScreen';
import { ReadinessScreen } from '../screens/ReadinessScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { Colors, Spacing, Typography, BorderRadius } from '../constants/theme';

export type TabParamList = {
  Dashboard: undefined;
  Scenario: undefined;
  Advisor: undefined;
  Progress: undefined;
  Readiness: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

const TAB_CONFIG: Record<string, { icon: string; activeIcon: string; label: string }> = {
  Dashboard: { icon: '⬡',  activeIcon: '⬡',  label: 'Dashboard' },
  Scenario:  { icon: '⚗',  activeIcon: '⚗',  label: 'Scenario'  },
  Advisor:   { icon: '◎',  activeIcon: '◎',  label: 'Advisor'   },
  Progress:  { icon: '◈',  activeIcon: '◈',  label: 'Progress'  },
  Readiness: { icon: '◉',  activeIcon: '◉',  label: 'Readiness' },
  Profile:   { icon: '☺',  activeIcon: '☺',  label: 'Profile'   },
};

function AnimatedTabItem({
  route,
  focused,
  onPress,
}: {
  route: { key: string; name: string };
  focused: boolean;
  onPress: () => void;
}) {
  const config = TAB_CONFIG[route.name];

  const scale = useRef(new Animated.Value(focused ? 1 : 0.88)).current;
  const opacity = useRef(new Animated.Value(focused ? 1 : 0.55)).current;
  const indicatorWidth = useRef(new Animated.Value(focused ? 24 : 0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: focused ? 1 : 0.88,
        useNativeDriver: true,
        tension: 160,
        friction: 10,
      }),
      Animated.timing(opacity, {
        toValue: focused ? 1 : 0.55,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(indicatorWidth, {
        toValue: focused ? 24 : 0,
        useNativeDriver: false,
        tension: 180,
        friction: 12,
      }),
    ]).start();
  }, [focused]);

  return (
    <TouchableOpacity
      key={route.key}
      onPress={onPress}
      activeOpacity={0.85}
      style={styles.tabItem}
    >
      {/* Top indicator bar */}
      <View style={styles.indicatorRow}>
        <Animated.View style={[styles.indicator, { width: indicatorWidth }]} />
      </View>

      {/* Icon — focused tab sits on a soft tinted pill */}
      <Animated.View
        style={[
          styles.iconWrap,
          focused && styles.iconWrapActive,
          { transform: [{ scale }] },
        ]}
      >
        <Animated.Text style={[styles.iconText, { opacity }, focused && styles.iconTextActive]}>
          {config.icon}
        </Animated.Text>
      </Animated.View>

      {/* Label */}
      <Animated.Text
        style={[styles.label, { opacity }, focused && styles.labelActive]}
        numberOfLines={1}
      >
        {config.label}
      </Animated.Text>
    </TouchableOpacity>
  );
}

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.tabBarWrapper, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.tabBar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <AnimatedTabItem
              key={route.key}
              route={route}
              focused={focused}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

export const TabNavigator: React.FC = () => {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Scenario"  component={ScenarioScreen} />
      <Tab.Screen name="Advisor"   component={AdvisorScreen} />
      <Tab.Screen name="Progress"  component={ProgressScreen} />
      <Tab.Screen name="Readiness" component={ReadinessScreen} />
      <Tab.Screen name="Profile"   component={ProfileScreen} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  // Floating pill tab bar — margin + tinted drop shadow reads premium
  // instead of a flat strip pinned to the screen edge.
  tabBarWrapper: {
    backgroundColor: 'transparent',
    paddingHorizontal: 14,
  },
  tabBar: {
    flexDirection: 'row',
    height: 62,
    paddingHorizontal: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xxl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: 'rgba(15, 55, 90, 0.16)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 14,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
  },
  indicatorRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  indicator: {
    height: 3,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
  },
  iconWrap: {
    width: 48,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
    marginBottom: 2,
  },
  iconWrapActive: {
    backgroundColor: Colors.infoLight,
  },
  iconText: {
    fontSize: 26,
    color: Colors.gray400,
    lineHeight: 30,
  },
  iconTextActive: {
    color: Colors.primary,
  },
  label: {
    fontSize: 10,
    fontWeight: Typography.medium,
    color: Colors.gray400,
    letterSpacing: 0.2,
  },
  labelActive: {
    fontWeight: Typography.bold,
    color: Colors.primary,
  },
});
