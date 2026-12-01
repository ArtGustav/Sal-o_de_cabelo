import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { FlatList, Icon as Ionicons, Pressable, SafeAreaView, ScrollView, Text, View } from '../components/AdaptiveUI';
import AppointmentCard from '../components/AppointmentCard';
import AppointmentFormModal from '../components/AppointmentFormModal';
import EmptyState from '../components/EmptyState';
import { useSalon } from '../services/SalonContext';
import colors from '../theme';

const statusFilters = [
  { label: 'Todos', value: 'all' },
  { label: 'Agendados', value: 'scheduled' },
  { label: 'Concluídos', value: 'completed' },
];
const dateFilters = [
  { label: 'Todas as datas', value: 'all' },
  { label: 'Hoje', value: 'today' },
  { label: 'Próximos', value: 'upcoming' },
];

function isSameDay(first, second) {
  return first.getFullYear() === second.getFullYear()
    && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();
}

export default function AgendaScreen({ navigation }) {
  const { appointments, clients, preferences, addAppointment, updateAppointment, deleteAppointment } = useSalon();
  const [status, setStatus] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [error, setError] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);

  const filteredAppointments = useMemo(() => appointments
    .filter((appointment) => status === 'all' || appointment.status === status)
    .filter((appointment) => {
      const date = new Date(appointment.date);
      if (dateFilter === 'today') return isSameDay(date, new Date());
      if (dateFilter === 'upcoming') return date >= new Date() && appointment.status !== 'completed';
      return true;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date)), [appointments, status, dateFilter]);

  const markCompleted = async (id) => {
    try {
      setError('');
      await updateAppointment(id, { status: 'completed' });
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível concluir o agendamento.');
      Alert.alert('Erro ao salvar', saveError.message || 'Tente novamente.');
    }
  };

  const openNewAppointment = () => {
    setEditingAppointment(null);
    setFormVisible(true);
  };

  const openEditAppointment = (appointment) => {
    setEditingAppointment(appointment);
    setFormVisible(true);
  };

  const saveAppointment = async (values) => {
    if (editingAppointment) {
      await updateAppointment(editingAppointment.id, values);
      return;
    }
    await addAppointment({ id: `appointment-${Date.now()}`, ...values });
  };

  const confirmDelete = (appointment) => {
    const completed = appointment.status === 'completed';
    Alert.alert(
      completed ? 'Excluir atendimento?' : 'Cancelar agendamento?',
      `${appointment.clientName} · ${appointment.service}`,
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: completed ? 'Excluir' : 'Cancelar agendamento',
          style: 'destructive',
          onPress: async () => {
            try {
              setError('');
              await deleteAppointment(appointment.id);
            } catch (deleteError) {
              setError(deleteError.message || 'Não foi possível excluir o agendamento.');
              Alert.alert('Erro ao salvar', deleteError.message || 'Tente novamente.');
            }
          },
        },
      ],
    );
  };

  const renderFilters = (filters, selected, onSelect) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
      {filters.map((filter) => (
        <Pressable key={filter.value} onPress={() => onSelect(filter.value)} style={[styles.chip, selected === filter.value && styles.chipSelected]}>
          <Text style={[styles.chipText, selected === filter.value && styles.chipTextSelected]}>{filter.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        contentContainerStyle={styles.content}
        data={filteredAppointments}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={(
          <View>
            <View style={styles.topRow}>
              <View>
                <Text style={styles.eyebrow}>{preferences.salonName.toLocaleUpperCase('pt-BR')}</Text>
                <Text style={styles.heading}>Agenda</Text>
              </View>
              <View style={styles.dateBadge}>
                <Ionicons name="calendar-outline" size={14} color={colors.primary} />
                <Text style={styles.dateText}>{new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}</Text>
              </View>
            </View>
            <View style={styles.summary}>
              <View>
                <Text style={styles.summaryNumber}>{filteredAppointments.length}</Text>
                <Text style={styles.summaryLabel}>na lista</Text>
              </View>
              <View style={styles.summaryDivider} />
              <Text style={styles.summaryCopy}>{appointments.filter((item) => item.status === 'scheduled').length} atendimentos aguardando</Text>
            </View>
            <Pressable onPress={openNewAppointment} style={styles.addButton} accessibilityRole="button">
              <Ionicons name="add" size={22} color="#FFFFFF" />
              <Text style={styles.addButtonText}>Novo agendamento</Text>
            </Pressable>
            <View style={styles.filterPanel}>
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>STATUS</Text>
                {renderFilters(statusFilters, status, setStatus)}
              </View>
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>DATA</Text>
                {renderFilters(dateFilters, dateFilter, setDateFilter)}
              </View>
            </View>
            {!!error && <Text style={styles.error}>{error}</Text>}
          </View>
        )}
        renderItem={({ item }) => (
          <AppointmentCard
            appointment={item}
            onComplete={() => markCompleted(item.id)}
            onEdit={() => openEditAppointment(item)}
            onDelete={() => confirmDelete(item)}
            onPress={() => navigation.navigate('AppointmentDetail', { appointmentId: item.id, appointment: item })}
          />
        )}
        ListEmptyComponent={<EmptyState compact title="Nenhum atendimento por aqui" message="Ajuste os filtros ou aguarde novos agendamentos." />}
      />
      <AppointmentFormModal
        visible={formVisible}
        appointment={editingAppointment}
        clients={clients}
        onClose={() => setFormVisible(false)}
        onSave={saveAppointment}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 16, flexGrow: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 3 },
  heading: { color: colors.ink, fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  dateBadge: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingVertical: 9, paddingHorizontal: 11 },
  dateText: { color: colors.ink, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  summary: { backgroundColor: colors.primaryDark, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  summaryNumber: { color: colors.accent, fontSize: 22, lineHeight: 25, fontWeight: '800' },
  summaryLabel: { color: '#F7E5E3', fontSize: 12 },
  summaryDivider: { width: 1, height: 28, backgroundColor: '#986C73', marginHorizontal: 13 },
  summaryCopy: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  addButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: colors.primary, minHeight: 44, borderRadius: 11, marginBottom: 9 },
  addButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  filterPanel: { marginBottom: 8 },
  filterGroup: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  filterLabel: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.5, width: 54 },
  filterRow: { alignItems: 'center', gap: 6 },
  chip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 15, paddingVertical: 7, paddingHorizontal: 10 },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.muted, fontSize: 12 },
  chipTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 8, padding: 9, marginBottom: 8, fontSize: 14 },
});
