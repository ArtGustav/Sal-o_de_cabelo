import React, { useState } from 'react';
import { Alert, Linking, StyleSheet } from 'react-native';
import { ActivityIndicator, Icon as Ionicons, Pressable, Text, View } from '../components/AdaptiveUI';
import AppointmentFormModal from '../components/AppointmentFormModal';
import ServiceCompletionModal from '../components/ServiceCompletionModal';
import StatusBadge from '../components/StatusBadge';
import { useSalon } from '../services/SalonContext';
import { formatCurrency } from '../services/currency';
import colors from '../theme';

export default function AppointmentDetailScreen({ route }) {
  const { appointments, clients, services, completeAppointment, reopenAppointment, updateAppointment, markAppointmentConfirmed } = useSalon();
  const [saving, setSaving] = useState(false);
  const [completionVisible, setCompletionVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const appointment = appointments.find((item) => item.id === route.params?.appointmentId)
    || route.params?.appointment;

  if (!appointment) {
    return <View style={styles.center}><Text style={styles.heading}>Agendamento não encontrado</Text></View>;
  }

  const date = new Date(appointment.date);
  const client = clients.find((item) => item.id === appointment.clientId);
  const serviceRecord = services.find((item) => item.appointmentId === appointment.id);
  const serviceDetails = serviceRecord || appointment.serviceDetails || {};
  const appointmentAmount = serviceDetails.amount ?? appointment.amount ?? null;
  const paymentMethod = serviceDetails.paymentMethod || appointment.paymentMethod || '';
  const hasFinancialDetails = appointmentAmount != null
    || serviceDetails.amountPaid != null
    || (!!paymentMethod && paymentMethod !== 'A definir');
  const complete = async (details) => {
    setSaving(true);
    try {
      return await completeAppointment(appointment.id, details);
    } finally {
      setSaving(false);
    }
  };
  const reopen = async () => {
    setSaving(true);
    try {
      await reopenAppointment(appointment.id);
    } catch (error) {
      Alert.alert('Erro ao salvar', error.message || 'Não foi possível reabrir o atendimento.');
    } finally {
      setSaving(false);
    }
  };
  const callClient = async () => {
    const phone = String(client?.phone || '').replace(/[^\d+]/g, '');
    if (!phone) {
      Alert.alert('Telefone indisponível', 'Adicione o telefone da cliente ao cadastro para ligar e confirmar o horário.');
      return;
    }
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      Alert.alert('Não foi possível ligar', 'Este aparelho não oferece uma opção para iniciar chamadas.');
    }
  };
  const markConfirmed = async () => {
    setConfirming(true);
    try {
      await markAppointmentConfirmed(appointment.id);
    } catch (error) {
      Alert.alert('Erro ao salvar', error.message || 'Não foi possível registrar a confirmação.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.heading}>{client?.name || appointment.clientName}</Text>
        <Text style={styles.service}>{appointment.service}</Text>
        <Pressable onPress={() => setEditVisible(true)} disabled={saving} style={styles.editButton}>
          <Ionicons name="create-outline" size={17} color={colors.primary} />
          <Text style={styles.editText}>Editar agendamento</Text>
        </Pressable>
        <View style={styles.divider} />
        <Text style={styles.label}>Data e horário</Text>
        <Text style={styles.value}>{date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · {date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Text>
        <Text style={styles.label}>Status</Text>
        <StatusBadge status={appointment.status} />
        {route.params?.confirmRequested && appointment.status !== 'completed' && (
          <Text style={styles.confirmPrompt}>Lembrete de confirmação: entre em contato com a cliente e registre a resposta.</Text>
        )}
        {appointment.status !== 'completed' && (
          <View style={styles.confirmActions}>
            {!!client?.phone && (
              <Pressable onPress={callClient} style={styles.callButton}>
                <Ionicons name="call-outline" size={17} color={colors.primary} />
                <Text style={styles.callText}>Ligar para confirmar</Text>
              </Pressable>
            )}
            {appointment.clientConfirmed ? (
              <View style={styles.confirmedBadge}>
                <Ionicons name="checkmark-circle" size={17} color={colors.success} />
                <Text style={styles.confirmedText}>Cliente confirmou</Text>
              </View>
            ) : (
              <Pressable onPress={markConfirmed} disabled={confirming} style={styles.confirmButton}>
                {confirming ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.confirmButtonText}>Marcar como confirmado</Text>}
              </Pressable>
            )}
          </View>
        )}
        {!!appointment.notes && <><Text style={styles.label}>Observações</Text><Text style={styles.value}>{appointment.notes}</Text></>}
        {(serviceRecord || appointment.serviceDetails || hasFinancialDetails) && (
          <>
            <Text style={styles.label}>{appointment.status === 'completed' ? 'Detalhes do serviço' : 'Valores do atendimento'}</Text>
            {appointmentAmount != null && <Text style={styles.value}>{appointment.status === 'completed' ? 'Valor do serviço' : 'Valor previsto'}: {formatCurrency(appointmentAmount)}</Text>}
            {serviceDetails.amountPaid != null && <Text style={styles.value}>Valor recebido: {formatCurrency(serviceDetails.amountPaid)}</Text>}
            {!!serviceDetails.durationMinutes && <Text style={styles.value}>Duração: {serviceDetails.durationMinutes} min</Text>}
            {!!paymentMethod && <Text style={styles.value}>{appointment.status === 'completed' ? 'Forma de pagamento' : 'Forma prevista'}: {paymentMethod}</Text>}
            {!!serviceDetails.notes && <Text style={styles.value}>{serviceDetails.notes}</Text>}
          </>
        )}
        {appointment.status !== 'completed' && (
          <Pressable onPress={() => setCompletionVisible(true)} disabled={saving} style={styles.button}>
            <Text style={styles.buttonText}>Marcar como concluído</Text>
          </Pressable>
        )}
        {appointment.status === 'completed' && (
          <Pressable onPress={reopen} disabled={saving} style={styles.reopenButton}>
            {saving ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.reopenText}>Reabrir atendimento</Text>}
          </Pressable>
        )}
      </View>
      <ServiceCompletionModal
        visible={completionVisible}
        appointment={appointment}
        onClose={() => setCompletionVisible(false)}
        onSave={complete}
      />
      <AppointmentFormModal
        visible={editVisible}
        appointment={appointment}
        clients={clients}
        onClose={() => setEditVisible(false)}
        onSave={(changes) => updateAppointment(appointment.id, changes)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 15, padding: 15, borderWidth: 1, borderColor: colors.border },
  heading: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  service: { color: colors.primary, fontSize: 16, marginTop: 5 },
  editButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 9, backgroundColor: colors.soft, marginTop: 10 },
  editText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 13 },
  label: { color: colors.muted, fontSize: 13, marginTop: 13, marginBottom: 5 },
  value: { color: colors.ink, fontSize: 15, textTransform: 'capitalize' },
  button: { backgroundColor: colors.primaryDark, borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 18 },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
  reopenButton: { backgroundColor: colors.soft, borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 18 },
  reopenText: { color: colors.primary, fontWeight: '700' },
  confirmPrompt: { color: colors.primaryDark, backgroundColor: colors.soft, borderRadius: 9, padding: 10, fontSize: 13, lineHeight: 18, marginTop: 9 },
  confirmActions: { gap: 7, marginTop: 10 },
  callButton: { minHeight: 42, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  callText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  confirmButton: { minHeight: 42, borderRadius: 10, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center' },
  confirmButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  confirmedBadge: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.soft, borderRadius: 10 },
  confirmedText: { color: colors.success, fontSize: 14, fontWeight: '700' },
});
