import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, Pressable, Text, View } from './AdaptiveUI';
import colors, { designTokens } from '../theme';

export default function QuickActionsFab({ bottomOffset, onNewAppointment, onNewClient }) {
  const [open, setOpen] = useState(false);

  const choose = (action) => {
    setOpen(false);
    action();
  };

  return (
    <View pointerEvents="box-none" style={[styles.container, { bottom: bottomOffset }]}>
      {open && (
        <View style={styles.menu} accessibilityRole="menu">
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
        </View>
      )}
      <Pressable
        onPress={() => setOpen((value) => !value)}
        style={styles.fab}
        accessibilityRole="button"
        accessibilityLabel={open ? 'Fechar ações rápidas' : 'Abrir ações rápidas'}
        accessibilityState={{ expanded: open }}
      >
        <Icon name={open ? 'close' : 'add'} size={27} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', right: 16, alignItems: 'flex-end', zIndex: 20 },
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
