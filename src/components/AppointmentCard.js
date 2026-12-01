import React from 'react';
import { StyleSheet } from 'react-native';
import { Icon as Ionicons, Pressable, Text, View } from './AdaptiveUI';
import StatusBadge from './StatusBadge';
import colors from '../theme';

export default function AppointmentCard({ appointment, onComplete, onEdit, onDelete, onPress }) {
  const date = new Date(appointment.date);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.timeColumn}>
          <Text style={styles.time}>{date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Text>
          <Text style={styles.day}>{date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</Text>
        </View>
        <Pressable onPress={onPress} style={styles.details} accessibilityRole="button" accessibilityLabel={`Detalhes do agendamento de ${appointment.clientName}`}>
          <Text style={styles.client} numberOfLines={1}>{appointment.clientName}</Text>
          <Text style={styles.service} numberOfLines={1}>{appointment.service}</Text>
          <StatusBadge status={appointment.status} />
        </Pressable>
        <View style={styles.iconActions}>
          <Pressable onPress={onEdit} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Editar agendamento">
            <Ionicons name="create-outline" size={20} color={colors.primary} />
          </Pressable>
          <Pressable onPress={onDelete} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Cancelar ou excluir agendamento">
            <Ionicons name="trash-outline" size={19} color={colors.danger} />
          </Pressable>
        </View>
      </View>
      {appointment.status !== 'completed' && (
        <Pressable onPress={onComplete} style={styles.completeButton} accessibilityRole="button" accessibilityLabel="Marcar atendimento como concluído">
          <Ionicons name="checkmark-circle-outline" size={18} color={colors.primaryDark} />
          <Text style={styles.completeText}>Marcar como concluído</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 11, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center' },
  timeColumn: { width: 58, borderRightWidth: 1, borderRightColor: colors.border, marginRight: 10, paddingRight: 8 },
  time: { color: colors.primary, fontWeight: '800', fontSize: 16 },
  day: { color: colors.muted, fontSize: 12, marginTop: 4 },
  details: { flex: 1, gap: 5, paddingVertical: 2 },
  client: { color: colors.ink, fontWeight: '700', fontSize: 16 },
  service: { color: colors.muted, fontSize: 14 },
  iconActions: { flexDirection: 'row', marginLeft: 5 },
  iconButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.background, marginLeft: 4 },
  completeButton: { minHeight: 40, borderRadius: 10, backgroundColor: colors.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 9 },
  completeText: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
});
