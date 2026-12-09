import React, { useState } from 'react';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform, StyleSheet } from 'react-native';
import { Icon, Pressable, Text, View } from './AdaptiveUI';
import { useAppearance } from '../services/AppearanceContext';
import { isDarkTheme } from '../theme';
import colors from '../theme';

function formatDate(value) {
  return value.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatTime(value) {
  return value.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function combineDateAndTime(current, selected, mode) {
  const next = new Date(current);
  if (mode === 'date') {
    next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
  } else {
    next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
  }
  return next;
}

export default function DateTimeField({ value, onChange, label = 'Data e horário' }) {
  const { colors: palette, effectiveTheme } = useAppearance();
  const [iosMode, setIosMode] = useState(null);
  const currentValue = value instanceof Date && Number.isFinite(value.getTime()) ? value : new Date();

  const openPicker = (mode) => {
    if (Platform.OS === 'ios') {
      setIosMode(mode);
      return;
    }

    DateTimePickerAndroid.open({
      value: currentValue,
      mode,
      is24Hour: true,
      onChange: (event, selected) => {
        if (event.type === 'set' && selected) {
          onChange(combineDateAndTime(currentValue, selected, mode));
        }
      },
    });
  };

  const updateIosPicker = (event, selected) => {
    if (event.type === 'set' && selected) {
      onChange(combineDateAndTime(currentValue, selected, iosMode));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <Pressable
          onPress={() => openPicker('date')}
          style={styles.field}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${formatDate(currentValue)}. Alterar data`}
        >
          <Icon name="calendar-outline" size={18} color={palette.primary} />
          <Text style={styles.value} numberOfLines={1}>{formatDate(currentValue)}</Text>
        </Pressable>
        <Pressable
          onPress={() => openPicker('time')}
          style={[styles.field, styles.timeField]}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${formatTime(currentValue)}. Alterar horário`}
        >
          <Icon name="time-outline" size={18} color={palette.primary} />
          <Text style={styles.value}>{formatTime(currentValue)}</Text>
        </Pressable>
      </View>
      {Platform.OS === 'ios' && iosMode && (
        <View style={styles.iosPicker}>
          <View style={styles.iosPickerHeader}>
            <Text style={styles.iosPickerTitle}>{iosMode === 'date' ? 'Escolher data' : 'Escolher horário'}</Text>
            <Pressable onPress={() => setIosMode(null)} accessibilityRole="button" accessibilityLabel="Concluir seleção">
              <Text style={styles.done}>OK</Text>
            </Pressable>
          </View>
          <DateTimePicker
            value={currentValue}
            mode={iosMode}
            display="spinner"
            locale="pt-BR"
            onChange={updateIosPicker}
            textColor={palette.ink}
            accentColor={palette.accent}
            themeVariant={isDarkTheme(effectiveTheme) ? 'dark' : 'light'}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 13 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '700', marginBottom: 7 },
  row: { flexDirection: 'row', gap: 8 },
  field: { minHeight: 48, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface },
  timeField: { flex: 0.62 },
  value: { flexShrink: 1, color: colors.ink, fontSize: 14, fontWeight: '600' },
  iosPicker: { marginTop: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface, overflow: 'hidden' },
  iosPickerHeader: { minHeight: 42, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  iosPickerTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  done: { color: colors.primary, fontWeight: '800', padding: 8 },
});
