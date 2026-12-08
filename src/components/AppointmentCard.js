import React from 'react';
import { StyleSheet } from 'react-native';
import { Icon as Ionicons, Pressable, Text, View } from './AdaptiveUI';
import ClientAvatar from './ClientAvatar';
import StatusBadge from './StatusBadge';
import { formatCurrency } from '../services/currency';
import colors, { designTokens } from '../theme';

export default function AppointmentCard({ appointment, client, onComplete, onReopen, onEdit, onDelete, onPress }) {
  const date = new Date(appointment.date);
  const amountPaid = appointment.serviceDetails?.amountPaid;
  const displayedAmount = amountPaid ?? appointment.amount;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.timeColumn}>
          <Text style={[styles.time, appointment.timeNotSet && styles.timeNotSet]}>
            {appointment.timeNotSet ? 'A definir' : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </Text>
          <Text style={styles.day}>{date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</Text>
        </View>
        <Pressable onPress={onPress} style={styles.details} accessibilityRole="button" accessibilityLabel={`Detalhes do agendamento de ${appointment.clientName}`}>
          <View style={styles.clientHeading}>
            <ClientAvatar client={client} name={appointment.clientName} size={34} />
            <View style={styles.clientCopy}>
              <Text style={styles.client} numberOfLines={1}>{appointment.clientName || 'Cliente'}</Text>
              <Text style={styles.service} numberOfLines={2}>{appointment.service || 'Serviço'}</Text>
            </View>
          </View>
          {displayedAmount != null && (
            <Text style={styles.amount}>
              {amountPaid != null ? 'Recebido' : 'Previsto'}: {formatCurrency(displayedAmount)}
            </Text>
          )}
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
      {appointment.status === 'completed' && (
        <Pressable onPress={onReopen} style={styles.reopenButton} accessibilityRole="button" accessibilityLabel="Reverter conclusão do atendimento">
          <Ionicons name="arrow-undo-outline" size={17} color={colors.primary} />
          <Text style={styles.reopenText}>Reabrir atendimento</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: designTokens.radii.card, padding: designTokens.spacing.md, marginBottom: designTokens.spacing.sm, borderWidth: 1, borderColor: colors.border, ...designTokens.elevation.card },
  row: { flexDirection: 'row', alignItems: 'center' },
  timeColumn: { width: 58, borderRightWidth: 1, borderRightColor: colors.border, marginRight: 9, paddingRight: 8 },
  time: { color: colors.primary, fontWeight: '800', fontSize: 15 },
  timeNotSet: { fontSize: 12 },
  day: { color: colors.muted, fontSize: 11, marginTop: 2 },
  details: { flex: 1, minWidth: 0, gap: 5, paddingVertical: 1 },
  clientHeading: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 },
  clientCopy: { flex: 1, minWidth: 0 },
  client: { color: colors.ink, fontWeight: '800', fontSize: 13 },
  service: { color: colors.primary, fontSize: 13, fontWeight: '800', marginTop: 2 },
  amount: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  iconActions: { flexDirection: 'row', marginLeft: 3 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: designTokens.radii.control, backgroundColor: colors.background, marginLeft: 3 },
  completeButton: { minHeight: 40, borderRadius: designTokens.radii.control, backgroundColor: colors.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 9 },
  completeText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  reopenButton: { minHeight: 40, borderRadius: designTokens.radii.control, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 9 },
  reopenText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
});
