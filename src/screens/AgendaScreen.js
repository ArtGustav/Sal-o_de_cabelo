import React, { useMemo, useState } from 'react';
import { Alert, Modal, Platform, StyleSheet } from 'react-native';
import { FlatList, Icon as Ionicons, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '../components/AdaptiveUI';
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
  { label: 'Todas', value: 'all' },
  { label: 'Hoje', value: 'today' },
  { label: 'Próximos', value: 'upcoming' },
];

function isSameDay(first, second) {
  return first.getFullYear() === second.getFullYear()
    && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateInput(value) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function parseDateInput(value) {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  if (parsed.getFullYear() !== Number(year)
    || parsed.getMonth() !== Number(month) - 1
    || parsed.getDate() !== Number(day)) return null;
  return dateKey(parsed);
}

export default function AgendaScreen({ navigation }) {
  const { appointments, clients, preferences, addAppointment, updateAppointment, deleteAppointment } = useSalon();
  const [status, setStatus] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [specificDate, setSpecificDate] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [dateError, setDateError] = useState('');
  const [error, setError] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);

  const filteredAppointments = useMemo(() => appointments
    .filter((appointment) => status === 'all' || appointment.status === status)
    .filter((appointment) => {
      const date = new Date(appointment.date);
      if (dateFilter === 'today') return isSameDay(date, new Date());
      if (dateFilter === 'upcoming') return date >= new Date() && appointment.status !== 'completed';
      if (dateFilter === 'specific') return dateKey(date) === specificDate;
      return true;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date)), [appointments, status, dateFilter, specificDate]);

  const hasActiveFilters = status !== 'all' || dateFilter !== 'all';
  const activeFilterCount = Number(status !== 'all') + Number(dateFilter !== 'all');
  const clearFilters = () => {
    setStatus('all');
    setDateFilter('all');
    setSpecificDate('');
    setDateInput('');
    setDateError('');
    setFiltersVisible(false);
  };

  const openFilters = () => {
    if (dateFilter === 'specific' && specificDate) {
      const [year, month, day] = specificDate.split('-');
      setDateInput(`${day}/${month}/${year}`);
    }
    setDateError('');
    setFiltersVisible(true);
  };

  const applySpecificDate = () => {
    const parsedDate = parseDateInput(dateInput);
    if (!parsedDate) {
      setDateError('Informe uma data válida no formato DD/MM/AAAA.');
      return;
    }
    setSpecificDate(parsedDate);
    setDateFilter('specific');
    setDateError('');
  };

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

  const renderFilterChip = (label, selected, onPress, accessibilityLabel, key = label) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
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
              <View style={styles.titleGroup}>
                <Text style={styles.eyebrow} numberOfLines={1}>{preferences.salonName.toLocaleUpperCase('pt-BR')}</Text>
                <Text style={styles.heading}>Agenda</Text>
              </View>
              <View style={styles.dateBadge}>
                <Ionicons name="calendar-outline" size={14} color={colors.primary} />
                <Text style={styles.dateText}>{new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}</Text>
              </View>
            </View>
            <View style={styles.summary}>
              <Text style={styles.summaryNumber}>{filteredAppointments.length}</Text>
              <View style={styles.summaryText}>
                <Text style={styles.summaryLabel}>atendimentos na lista</Text>
                <Text style={styles.summaryCopy}>{appointments.filter((item) => item.status === 'scheduled').length} aguardando</Text>
              </View>
            </View>
            <Pressable onPress={openNewAppointment} style={styles.addButton} accessibilityRole="button">
              <Ionicons name="add" size={20} color="#FFFFFF" />
              <Text style={styles.addButtonText}>Novo agendamento</Text>
            </Pressable>
            <View style={styles.quickFilterBar}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickChips}>
                {renderFilterChip(
                  'Hoje',
                  dateFilter === 'today',
                  () => setDateFilter(dateFilter === 'today' ? 'all' : 'today'),
                  'Atalhos: mostrar atendimentos de hoje',
                  'quick-today',
                )}
                {renderFilterChip(
                  'Próximos',
                  dateFilter === 'upcoming',
                  () => setDateFilter(dateFilter === 'upcoming' ? 'all' : 'upcoming'),
                  'Atalhos: mostrar próximos atendimentos',
                  'quick-upcoming',
                )}
                {renderFilterChip(
                  'Agendados',
                  status === 'scheduled',
                  () => setStatus(status === 'scheduled' ? 'all' : 'scheduled'),
                  'Atalhos: mostrar atendimentos agendados',
                  'quick-scheduled',
                )}
              </ScrollView>
              <Pressable
                onPress={openFilters}
                style={[styles.filterButton, hasActiveFilters && styles.filterButtonActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: hasActiveFilters }}
                accessibilityLabel={activeFilterCount ? `Filtros, ${activeFilterCount} ativos` : 'Abrir filtros'}
              >
                <Ionicons name="options-outline" size={17} color={hasActiveFilters ? '#FFFFFF' : colors.primary} />
                <Text style={[styles.filterButtonText, hasActiveFilters && styles.filterButtonTextActive]}>Filtros</Text>
                {activeFilterCount > 0 && (
                  <View style={styles.filterCountBadge}>
                    <Text style={styles.filterCountText}>{activeFilterCount}</Text>
                  </View>
                )}
              </Pressable>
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
        ListEmptyComponent={(
          <View style={styles.emptyContainer}>
            <EmptyState
              compact
              title={hasActiveFilters ? 'Nenhum atendimento encontrado' : 'Nenhum atendimento por aqui'}
              message={hasActiveFilters ? 'Tente outra combinação ou limpe os filtros.' : 'Aguarde novos agendamentos ou crie um atendimento.'}
            />
            {hasActiveFilters && (
              <Pressable onPress={clearFilters} style={styles.clearButton} accessibilityRole="button">
                <Ionicons name="close-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.clearButtonText}>Limpar filtros</Text>
              </Pressable>
            )}
          </View>
        )}
      />
      <Modal
        visible={filtersVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFiltersVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable style={styles.modalDismissArea} onPress={() => setFiltersVisible(false)} accessibilityLabel="Fechar filtros" />
          <SafeAreaView style={styles.filterModal} edges={['bottom']}>
              <View style={styles.modalHandle} />
              <View style={styles.modalHeading}>
                <View>
                  <Text style={styles.dialogTitle}>Filtros da agenda</Text>
                  <Text style={styles.dialogDescription}>Combine status e período.</Text>
                </View>
                <Pressable onPress={() => setFiltersVisible(false)} style={styles.closeModalButton} accessibilityRole="button" accessibilityLabel="Fechar filtros">
                  <Ionicons name="close" size={22} color={colors.muted} />
                </Pressable>
              </View>
              <ScrollView
                style={styles.filterScroll}
                contentContainerStyle={styles.filterScrollContent}
                keyboardShouldPersistTaps="handled"
              >
            <Text style={styles.modalSectionTitle}>Status</Text>
            <View style={styles.modalOptionRow}>
              {statusFilters.map((filter) => renderFilterChip(
                filter.label,
                status === filter.value,
                () => setStatus(filter.value),
                `Filtrar por status: ${filter.label}`,
                `status-${filter.value}`,
              ))}
            </View>
            <Text style={styles.modalSectionTitle}>Período</Text>
            <View style={styles.modalOptionRow}>
              {dateFilters.map((filter) => renderFilterChip(
                filter.label,
                dateFilter === filter.value,
                () => setDateFilter(filter.value),
                `Filtrar por período: ${filter.label}`,
                `period-${filter.value}`,
              ))}
            </View>
            <Text style={styles.modalSectionTitle}>Data específica</Text>
            <View style={styles.dateInputRow}>
              <TextInput
                value={dateInput}
                onChangeText={(value) => {
                  setDateInput(formatDateInput(value));
                  setDateError('');
                }}
                placeholder="DD/MM/AAAA"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                maxLength={10}
                style={styles.dateInput}
                accessibilityLabel="Data específica no formato dia, mês e ano"
              />
              <Pressable onPress={applySpecificDate} style={styles.applyDateButton} accessibilityRole="button">
                <Text style={styles.applyDateText}>Aplicar</Text>
              </Pressable>
            </View>
            {!!dateError && <Text accessibilityRole="alert" style={styles.dateError}>{dateError}</Text>}
            <View style={styles.dialogActions}>
              <Pressable onPress={clearFilters} style={styles.clearModalButton} accessibilityRole="button">
                <Text style={styles.clearModalText}>Limpar filtros</Text>
              </Pressable>
              <Pressable onPress={() => setFiltersVisible(false)} style={styles.applyDateButton} accessibilityRole="button">
                <Text style={styles.applyDateText}>Ver resultados</Text>
              </Pressable>
            </View>
              </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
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
  content: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 12, flexGrow: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  titleGroup: { flex: 1 },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginBottom: 1 },
  heading: { color: colors.ink, fontSize: 21, fontWeight: '800', letterSpacing: -0.5, lineHeight: 25 },
  dateBadge: { flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingVertical: 6, paddingHorizontal: 8 },
  dateText: { color: colors.ink, fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  summary: { backgroundColor: colors.primaryDark, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 6 },
  summaryNumber: { color: colors.accent, fontSize: 20, lineHeight: 24, fontWeight: '800' },
  summaryText: { flex: 1 },
  summaryLabel: { color: '#F7E5E3', fontSize: 12, fontWeight: '700' },
  summaryCopy: { color: '#FFFFFF', fontSize: 11, marginTop: 1 },
  addButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.primaryDark, minHeight: 38, borderRadius: 10, marginBottom: 6 },
  addButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  quickFilterBar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  quickChips: { alignItems: 'center', gap: 5, paddingRight: 2 },
  filterButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: 9, backgroundColor: colors.surface },
  filterButtonActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  filterButtonText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  filterButtonTextActive: { color: '#FFFFFF' },
  filterCountBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  filterCountText: { color: colors.primaryDark, fontSize: 10, fontWeight: '800' },
  chip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingVertical: 5, paddingHorizontal: 8 },
  chipSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  chipTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 8, padding: 9, marginBottom: 8, fontSize: 14 },
  emptyContainer: { alignItems: 'center' },
  clearButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primaryDark, borderRadius: 10, minHeight: 44, paddingHorizontal: 14, marginBottom: 16 },
  clearButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  modalDismissArea: { flex: 1 },
  filterModal: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 18, paddingTop: 9, paddingBottom: 22 },
  filterScroll: { flexShrink: 1 },
  filterScrollContent: { paddingBottom: 8 },
  modalHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: colors.border, marginBottom: 12 },
  modalHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  closeModalButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dialogTitle: { color: colors.ink, fontSize: 19, fontWeight: '800' },
  dialogDescription: { color: colors.muted, fontSize: 13, marginTop: 2 },
  modalSectionTitle: { color: colors.ink, fontSize: 14, fontWeight: '800', marginTop: 10, marginBottom: 6 },
  modalOptionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  dateInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateInput: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: colors.ink, fontSize: 16, letterSpacing: 1 },
  dateError: { color: colors.danger, fontSize: 13, marginTop: 6 },
  dialogActions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 14 },
  clearModalButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  clearModalText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  applyDateButton: { minHeight: 42, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primaryDark, borderRadius: 10, paddingHorizontal: 14 },
  applyDateText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
