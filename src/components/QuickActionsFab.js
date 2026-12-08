import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { Icon, Pressable, Text, View } from './AdaptiveUI';
import { useAppearance } from '../services/AppearanceContext';
import colors, { designTokens } from '../theme';

export default function QuickActionsFab({ bottomOffset, onNewAppointment, onNewClient }) {
  const { colors: palette } = useAppearance();
  const [open, setOpen] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: open ? 1 : 0,
      useNativeDriver: true,
      damping: 18,
      stiffness: 220,
      mass: 0.7,
    }).start();
  }, [open, progress]);

  const choose = (action) => {
    setOpen(false);
    action();
  };

  const menuAnimatedStyle = {
    opacity: progress,
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
    ],
  };
  const iconAnimatedStyle = {
    transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }],
  };

  return (
    <View pointerEvents="box-none" style={styles.root}>
      {open && (
        <Pressable
          onPress={() => setOpen(false)}
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel="Fechar ações rápidas"
        />
      )}
      <View pointerEvents="box-none" style={[styles.container, { bottom: bottomOffset }]}>
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[
            styles.menu,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: palette.shadow,
            },
            menuAnimatedStyle,
          ]}
          accessibilityRole="menu"
        >
          <Pressable
            onPress={() => choose(onNewAppointment)}
            style={styles.menuOption}
            accessibilityRole="button"
            accessibilityLabel="Criar novo agendamento"
          >
            <Icon name="calendar-outline" size={19} color={colors.primary} />
            <Text style={styles.menuText}>Novo serviço / agendamento</Text>
          </Pressable>
          <Pressable
            onPress={() => choose(onNewClient)}
            style={styles.menuOption}
            accessibilityRole="button"
            accessibilityLabel="Registrar cliente"
          >
            <Icon name="person-add-outline" size={19} color={colors.primary} />
            <Text style={styles.menuText}>Registrar cliente</Text>
          </Pressable>
        </Animated.View>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        style={styles.fab}
        accessibilityRole="button"
        accessibilityLabel={open ? 'Fechar ações rápidas' : 'Abrir ações rápidas'}
        accessibilityState={{ expanded: open }}
      >
        <Animated.View style={iconAnimatedStyle}>
          <Icon name="add" size={27} color="#FFFFFF" />
        </Animated.View>
      </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 20 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.16)' },
  container: { position: 'absolute', right: 16, alignItems: 'flex-end' },
  menu: {
    minWidth: 236,
    marginBottom: 10,
    paddingVertical: 5,
    borderRadius: designTokens.radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...designTokens.elevation.floating,
  },
  menuOption: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13 },
  menuText: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '700' },
  fab: {
    width: 56,
    height: 56,
    borderRadius: designTokens.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryDark,
    ...designTokens.elevation.floating,
  },
});
