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
          <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.completeText}>Marcar como concluído</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 12, padding: 9, marginBottom: 6, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center' },
  timeColumn: { width: 54, borderRightWidth: 1, borderRightColor: colors.border, marginRight: 8, paddingRight: 7 },
  time: { color: colors.primary, fontWeight: '800', fontSize: 15 },
  day: { color: colors.muted, fontSize: 11, marginTop: 2 },
  details: { flex: 1, gap: 3, paddingVertical: 1 },
  client: { color: colors.ink, fontWeight: '700', fontSize: 15 },
  service: { color: colors.muted, fontSize: 13 },
  iconActions: { flexDirection: 'row', marginLeft: 3 },
  iconButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.background, marginLeft: 3 },
  completeButton: { minHeight: 36, borderRadius: 9, backgroundColor: colors.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 },
  completeText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
});
