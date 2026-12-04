import React, { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { ActivityIndicator, Pressable, Text, View } from '../components/AdaptiveUI';
import StatusBadge from '../components/StatusBadge';
import { useSalon } from '../services/SalonContext';
import colors from '../theme';

export default function AppointmentDetailScreen({ route }) {
  const { appointments, updateAppointment } = useSalon();
  const [saving, setSaving] = useState(false);
  const appointment = appointments.find((item) => item.id === route.params?.appointmentId)
    || route.params?.appointment;

  if (!appointment) {
    return <View style={styles.center}><Text style={styles.heading}>Agendamento não encontrado</Text></View>;
  }

  const date = new Date(appointment.date);
  const complete = async () => {
    setSaving(true);
    try {
      await updateAppointment(appointment.id, { status: 'completed' });
    } catch (error) {
      Alert.alert('Erro ao salvar', error.message || 'Não foi possível concluir o atendimento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.heading}>{appointment.clientName}</Text>
        <Text style={styles.service}>{appointment.service}</Text>
        <View style={styles.divider} />
        <Text style={styles.label}>Data e horário</Text>
        <Text style={styles.value}>{date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · {date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Text>
        <Text style={styles.label}>Status</Text>
        <StatusBadge status={appointment.status} />
        {!!appointment.notes && <><Text style={styles.label}>Observações</Text><Text style={styles.value}>{appointment.notes}</Text></>}
        {appointment.status !== 'completed' && (
          <Pressable onPress={complete} disabled={saving} style={styles.button}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Marcar como concluído</Text>}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 15, padding: 15, borderWidth: 1, borderColor: colors.border },
  heading: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  service: { color: colors.primary, fontSize: 16, marginTop: 5 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 13 },
  label: { color: colors.muted, fontSize: 13, marginTop: 13, marginBottom: 5 },
  value: { color: colors.ink, fontSize: 15, textTransform: 'capitalize' },
  button: { backgroundColor: colors.primaryDark, borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 18 },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
