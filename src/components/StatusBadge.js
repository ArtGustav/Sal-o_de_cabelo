import React from 'react';
import { StyleSheet } from 'react-native';
import { Text, View } from './AdaptiveUI';
import colors from '../theme';

export default function StatusBadge({ status }) {
  const completed = status === 'completed';
  return (
    <View style={[styles.badge, completed ? styles.completed : styles.scheduled]}>
      <Text style={[styles.text, completed ? styles.completedText : styles.scheduledText]}>
        {completed ? 'Concluído' : 'Agendado'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start' },
  completed: { backgroundColor: '#E8F3EA' },
  scheduled: { backgroundColor: colors.soft },
  text: { fontSize: 12, fontWeight: '700' },
  completedText: { color: colors.success },
  scheduledText: { color: colors.primaryDark },
});
