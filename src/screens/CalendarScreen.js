import React, { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { FlatList, Icon as Ionicons, Pressable, SafeAreaView, Text, View } from '../components/AdaptiveUI';
import ClientAvatar from '../components/ClientAvatar';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import { useSalon } from '../services/SalonContext';
import { formatCurrency, getDateKey, getServiceAmount } from '../services/financialReports';
import colors, { designTokens } from '../theme';

const weekDays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function localDateKey(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? getDateKey(date) : '';
}

function AppointmentEvent({ item, service, client, clientName, onPress }) {
  const date = new Date(item.date);
  const amount = service ? getServiceAmount(service) : null;
  return (
    <Pressable onPress={onPress} style={styles.eventCard} accessibilityRole="button">
      <View style={styles.eventTime}>
        <Text style={styles.eventHour}>{date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Text>
      </View>
      <View style={styles.eventInfo}>
        <View style={styles.eventTitleRow}>
        <ClientAvatar client={client} name={clientName || item.clientName} size={34} />
        <View style={styles.eventCopy}>
          <Text style={styles.eventClient} numberOfLines={1}>{clientName || item.clientName || 'Cliente'}</Text>
          <Text style={styles.eventService} numberOfLines={2}>{item.service || service?.name || 'Serviço'}</Text>
        </View>
          <StatusBadge status={item.status} />
        </View>
        {!!item.notes && <Text style={styles.eventNote} numberOfLines={2}>{item.notes}</Text>}
        {service && (
          <View style={styles.recordDetails}>
            {amount !== null && <Text style={styles.recordText}>Pago {formatCurrency(amount)}</Text>}
            {!!service.paymentMethod && <Text style={styles.recordText}>{service.paymentMethod}</Text>}
            {!!service.durationMinutes && <Text style={styles.recordText}>{service.durationMinutes} min</Text>}
            {!!service.notes && <Text style={styles.recordText} numberOfLines={1}>{service.notes}</Text>}
          </View>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

function StandaloneServiceEvent({ service, client, clientName }) {
  const amount = getServiceAmount(service);
  return (
    <View style={styles.eventCard}>
      <View style={[styles.eventTime, styles.serviceTime]}>
        <Ionicons name="checkmark" size={16} color={colors.success} />
      </View>
      <View style={styles.eventInfo}>
        <View style={styles.eventTitleRow}>
          <ClientAvatar client={client} name={clientName || service.clientName} size={34} />
          <View style={styles.eventCopy}>
            <Text style={styles.eventClient} numberOfLines={1}>{clientName || service.clientName || 'Cliente'}</Text>
            <Text style={styles.eventService} numberOfLines={2}>{service.name || 'Serviço concluído'}</Text>
          </View>
        </View>
        <View style={styles.recordDetails}>
          {amount !== null && <Text style={styles.recordText}>Pago {formatCurrency(amount)}</Text>}
          {!!service.paymentMethod && <Text style={styles.recordText}>{service.paymentMethod}</Text>}
          {!!service.notes && <Text style={styles.recordText}>{service.notes}</Text>}
        </View>
      </View>
    </View>
  );
}

export default function CalendarScreen({ navigation }) {
  const { appointments, services, clients } = useSalon();
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const appointmentMap = useMemo(() => new Map(appointments.map((item) => [item.id, item])), [appointments]);
  const clientsById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const servicesByAppointment = useMemo(() => new Map(services
    .filter((service) => service.appointmentId)
    .map((service) => [service.appointmentId, service])), [services]);
  const appointmentsByDay = useMemo(() => {
    const grouped = new Map();
    appointments.forEach((appointment) => {
      const key = localDateKey(appointment.date);
      if (!key) return;
      grouped.set(key, [...(grouped.get(key) || []), appointment]);
    });
    return grouped;
  }, [appointments]);
  const unlinkedServicesByDay = useMemo(() => {
    const grouped = new Map();
    services.filter((service) => !appointmentMap.has(service.appointmentId)).forEach((service) => {
      const key = localDateKey(service.completedAt);
      if (!key) return;
      grouped.set(key, [...(grouped.get(key) || []), service]);
    });
    return grouped;
  }, [services, appointmentMap]);

  const monthCells = useMemo(() => [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ], [daysInMonth, firstWeekday]);
  const selectedKey = getDateKey(selectedDate);
  const selectedAppointments = appointmentsByDay.get(selectedKey) || [];
  const selectedOrphanServices = unlinkedServicesByDay.get(selectedKey) || [];
  const selectedRecords = [
    ...selectedAppointments.map((item) => ({ kind: 'appointment', id: item.id, appointment: item })),
    ...selectedOrphanServices.map((service) => ({ kind: 'service', id: service.id, service })),
  ].sort((a, b) => {
    const first = a.kind === 'appointment' ? new Date(a.appointment.date) : new Date(a.service.completedAt);
    const second = b.kind === 'appointment' ? new Date(b.appointment.date) : new Date(b.service.completedAt);
    return first - second;
  });

  const shiftMonth = (amount) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
    setSelectedDate((current) => {
      const target = new Date(current.getFullYear(), current.getMonth() + amount, 1);
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      return new Date(target.getFullYear(), target.getMonth(), Math.min(current.getDate(), lastDay));
    });
  };

  const header = (
    <View>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>AGENDA DO SALÃO</Text>
        <View style={styles.monthControls}>
          <Pressable onPress={() => shiftMonth(-1)} style={styles.monthArrow} accessibilityRole="button" accessibilityLabel="Mês anterior">
            <Ionicons name="chevron-back" size={20} color={colors.primary} />
          </Pressable>
          <Pressable onPress={() => shiftMonth(1)} style={styles.monthArrow} accessibilityRole="button" accessibilityLabel="Próximo mês">
            <Ionicons name="chevron-forward" size={20} color={colors.primary} />
          </Pressable>
        </View>
      </View>
      <Text style={styles.monthName}>{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</Text>
      <View style={styles.calendarCard}>
        <View style={styles.weekHeader}>
          {weekDays.map((day) => <Text key={day} style={styles.weekDay}>{day}</Text>)}
        </View>
        {Array.from({ length: Math.ceil(monthCells.length / 7) }, (_, row) => (
          <View key={`week-${row}`} style={styles.weekRow}>
            {monthCells.slice(row * 7, row * 7 + 7).map((day, column) => {
              if (!day) return <View key={`empty-${row}-${column}`} style={styles.dayCell} />;
              const date = new Date(year, monthIndex, day);
              const key = getDateKey(date);
              const count = (appointmentsByDay.get(key) || []).length + (unlinkedServicesByDay.get(key) || []).length;
              const selected = key === selectedKey;
              const today = key === getDateKey(new Date());
              return (
                <Pressable
                  key={key}
                  onPress={() => setSelectedDate(date)}
                  style={[styles.dayCell, selected && styles.daySelected, today && !selected && styles.dayToday]}
                  accessibilityRole="button"
                  accessibilityLabel={`${day} de ${date.toLocaleDateString('pt-BR', { month: 'long' })}${count ? `, ${count} registros` : ''}`}
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.dayNumber, selected && styles.dayNumberSelected]}>{day}</Text>
                  {count > 0 && (
                    <View style={[styles.dayCount, selected && styles.dayCountSelected]}>
                      <Text style={[styles.dayCountText, selected && styles.dayCountTextSelected]}>{count > 9 ? '9+' : count}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.selectedHeading}>
        <View>
          <Text style={styles.selectedTitle}>{selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          <Text style={styles.selectedHint}>{selectedRecords.length} {selectedRecords.length === 1 ? 'registro' : 'registros'}</Text>
        </View>
        <Pressable onPress={() => navigation.navigate('Início', { screen: 'Agenda' })} style={styles.agendaButton} accessibilityRole="button">
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <Text style={styles.agendaButtonText}>Agenda</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        contentContainerStyle={styles.content}
        data={selectedRecords}
        keyExtractor={(item) => `${item.kind}-${item.id}`}
        ListHeaderComponent={header}
        renderItem={({ item }) => item.kind === 'appointment'
          ? (
            <AppointmentEvent
              item={item.appointment}
              service={servicesByAppointment.get(item.appointment.id)}
              client={clientsById.get(item.appointment.clientId)}
              clientName={clientsById.get(item.appointment.clientId)?.name}
              onPress={() => navigation.navigate('AppointmentDetail', { appointmentId: item.appointment.id, appointment: item.appointment })}
            />
          )
          : <StandaloneServiceEvent
            service={item.service}
            client={clientsById.get(item.service.clientId)}
            clientName={clientsById.get(item.service.clientId)?.name}
          />}
        ListEmptyComponent={(
          <EmptyState compact title="Nenhum registro neste dia" message="Selecione outra data ou consulte a Agenda para criar um atendimento." />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: designTokens.spacing.md, paddingTop: designTokens.spacing.md, paddingBottom: designTokens.spacing.xl, flexGrow: 1 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.ink, fontSize: 24, fontWeight: '800', marginTop: 2, letterSpacing: -0.4 },
  monthControls: { flexDirection: 'row', gap: designTokens.spacing.sm },
  monthArrow: { width: 42, height: 42, borderRadius: designTokens.radii.control, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...designTokens.elevation.card },
  monthName: { color: colors.ink, fontSize: 18, fontWeight: '800', textTransform: 'capitalize', marginTop: designTokens.spacing.md, marginBottom: designTokens.spacing.sm },
  calendarCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: designTokens.radii.card, padding: designTokens.spacing.sm, ...designTokens.elevation.card },
  weekHeader: { flexDirection: 'row', marginBottom: 3 },
  weekDay: { width: `${100 / 7}%`, textAlign: 'center', color: colors.muted, fontSize: 11, fontWeight: '700', paddingVertical: 6 },
  weekRow: { flexDirection: 'row' },
  dayCell: { width: `${100 / 7}%`, minHeight: 47, alignItems: 'center', justifyContent: 'center', borderRadius: designTokens.radii.control, paddingVertical: 3 },
  daySelected: { backgroundColor: colors.primaryDark },
  dayToday: { backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.primary },
  dayNumber: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  dayNumberSelected: { color: '#FFFFFF', fontWeight: '800' },
  dayCount: { minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft, marginTop: 1 },
  dayCountSelected: { backgroundColor: colors.accent },
  dayCountText: { color: colors.primary, fontSize: 9, lineHeight: 12, fontWeight: '800' },
  dayCountTextSelected: { color: colors.primaryDark },
  selectedHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: designTokens.spacing.lg, marginBottom: designTokens.spacing.sm },
  selectedTitle: { color: colors.ink, fontSize: 17, fontWeight: '800', textTransform: 'capitalize' },
  selectedHint: { color: colors.muted, fontSize: 12, marginTop: 3 },
  agendaButton: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 40, paddingHorizontal: 12, borderRadius: designTokens.radii.control, backgroundColor: colors.soft },
  agendaButtonText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  eventCard: { flexDirection: 'row', alignItems: 'flex-start', gap: designTokens.spacing.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: designTokens.radii.card, padding: designTokens.spacing.md, marginBottom: designTokens.spacing.sm, ...designTokens.elevation.card },
  eventTime: { minWidth: 48, minHeight: 40, borderRadius: designTokens.radii.control, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  serviceTime: { backgroundColor: colors.soft },
  eventHour: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  eventInfo: { flex: 1, minWidth: 0 },
  eventTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 },
  eventCopy: { flex: 1, minWidth: 0 },
  eventClient: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  eventService: { color: colors.ink, fontSize: 13, fontWeight: '800', marginTop: 2 },
  eventNote: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 4 },
  recordDetails: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  recordText: { color: colors.success, fontSize: 11, fontWeight: '700' },
});
