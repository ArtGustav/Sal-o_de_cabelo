import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Platform, StyleSheet } from 'react-native';
import { FlatList, Icon as Ionicons, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '../components/AdaptiveUI';
import AppointmentCard from '../components/AppointmentCard';
import AppointmentActionModal from '../components/AppointmentActionModal';
import AppointmentFormModal from '../components/AppointmentFormModal';
import EmptyState from '../components/EmptyState';
import ServiceCompletionModal from '../components/ServiceCompletionModal';
import { useSalon } from '../services/SalonContext';
import colors, { designTokens } from '../theme';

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

export default function AgendaScreen({ navigation, route }) {
  const { appointments, clients, preferences, addAppointment, updateAppointment, completeAppointment, reopenAppointment, deleteAppointment } = useSalon();
  const clientsById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const [status, setStatus] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [specificDate, setSpecificDate] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [dateError, setDateError] = useState('');
  const [error, setError] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [completionAppointment, setCompletionAppointment] = useState(null);
  const [actionTarget, setActionTarget] = useState(null);
  const [actionType, setActionType] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');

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

  const saveCompletion = async (details) => {
    if (!completionAppointment) return;
    try {
      setError('');
      return await completeAppointment(completionAppointment.id, details);
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível concluir o agendamento.');
      throw saveError;
    }
  };

  const openAction = (appointment, type) => {
    setActionTarget(appointment);
    setActionType(type);
    setActionError('');
  };

  const confirmAction = async () => {
    if (!actionTarget || actionBusy) return;
    setActionBusy(true);
    setActionError('');
    try {
      const result = actionType === 'reopen'
        ? await reopenAppointment(actionTarget.id)
        : await deleteAppointment(actionTarget.id);
      setActionTarget(null);
      if (result?.notificationWarning) {
        Alert.alert(actionType === 'reopen' ? 'Atendimento reaberto' : 'Atendimento excluído', result.notificationWarning);
      }
    } catch (actionFailure) {
      setActionError(actionFailure.message || 'Não foi possível atualizar o atendimento.');
    } finally {
      setActionBusy(false);
    }
  };

  const openNewAppointment = () => {
    setEditingAppointment(null);
    setFormVisible(true);
  };

  useEffect(() => {
    if (route.params?.quickAction !== 'newAppointment') return;
    openNewAppointment();
    navigation.setParams({ quickAction: undefined, quickActionId: undefined });
  }, [navigation, route.params?.quickAction, route.params?.quickActionId]);

  const openEditAppointment = (appointment) => {
    setEditingAppointment(appointment);
    setFormVisible(true);
  };

  const saveAppointment = async (values) => {
    if (editingAppointment) {
      return updateAppointment(editingAppointment.id, values);
    }
    return addAppointment({ id: `appointment-${Date.now()}`, ...values });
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
              <Pressable
                onPress={() => navigation.navigate('Calendar')}
                style={styles.dateBadge}
                accessibilityRole="button"
                accessibilityLabel="Abrir calendário mensal com dias e eventos"
              >
                <Ionicons name="calendar-number-outline" size={16} color={colors.primary} />
                <Text style={styles.dateText}>Calendário</Text>
              </Pressable>
            </View>
            <View style={styles.summary}>
              <Text style={styles.summaryNumber}>{filteredAppointments.length}</Text>
              <View style={styles.summaryText}>
                <Text style={styles.summaryLabel}>atendimentos na lista</Text>
                <Text style={styles.summaryCopy}>{appointments.filter((item) => item.status === 'scheduled').length} aguardando</Text>
              </View>
            </View>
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
            client={clientsById.get(item.clientId)}
            onComplete={() => setCompletionAppointment(item)}
            onReopen={() => openAction(item, 'reopen')}
            onEdit={() => openEditAppointment(item)}
            onDelete={() => openAction(item, 'delete')}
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
      <ServiceCompletionModal
        visible={Boolean(completionAppointment)}
        appointment={completionAppointment}
        onClose={() => setCompletionAppointment(null)}
        onSave={saveCompletion}
      />
      <AppointmentActionModal
        visible={Boolean(actionTarget)}
        title={actionType === 'reopen' ? 'Reabrir atendimento?' : actionTarget?.status === 'completed' ? 'Excluir atendimento?' : 'Cancelar agendamento?'}
        message={actionType === 'reopen'
          ? `${actionTarget?.clientName} · ${actionTarget?.service} voltará para os agendamentos.`
          : `${actionTarget?.clientName} · ${actionTarget?.service}. O registro será removido do Início e do Financeiro.`}
        confirmLabel={actionType === 'reopen' ? 'Reabrir' : actionTarget?.status === 'completed' ? 'Excluir' : 'Cancelar agendamento'}
        destructive={actionType === 'delete'}
        loading={actionBusy}
        error={actionError}
        onCancel={() => {
          if (!actionBusy) setActionTarget(null);
        }}
        onConfirm={confirmAction}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: designTokens.spacing.md, paddingTop: designTokens.spacing.sm, paddingBottom: 112, flexGrow: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: designTokens.spacing.md },
  titleGroup: { flex: 1 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginBottom: 2 },
  heading: { color: colors.ink, fontSize: 24, fontWeight: '800', letterSpacing: -0.5, lineHeight: 29 },
  dateBadge: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.surface, borderRadius: designTokens.radii.control, borderWidth: 1, borderColor: colors.border, paddingVertical: 9, paddingHorizontal: 11, ...designTokens.elevation.card },
  dateText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  summary: { backgroundColor: colors.primaryDark, borderRadius: designTokens.radii.card, paddingHorizontal: designTokens.spacing.md, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: designTokens.spacing.md },
  summaryNumber: { color: colors.accent, fontSize: 20, lineHeight: 24, fontWeight: '800' },
  summaryText: { flex: 1 },
  summaryLabel: { color: '#F7E5E3', fontSize: 12, fontWeight: '700' },
  summaryCopy: { color: '#FFFFFF', fontSize: 11, marginTop: 1 },
  quickFilterBar: { flexDirection: 'row', alignItems: 'center', gap: designTokens.spacing.sm, marginBottom: designTokens.spacing.md },
  quickChips: { alignItems: 'center', gap: 6, paddingRight: 2 },
  filterButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 40, borderRadius: designTokens.radii.control, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: 10, backgroundColor: colors.surface },
  filterButtonActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  filterButtonText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  filterButtonTextActive: { color: '#FFFFFF' },
  filterCountBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  filterCountText: { color: colors.primaryDark, fontSize: 10, fontWeight: '800' },
  chip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: designTokens.radii.pill, paddingVertical: 7, paddingHorizontal: 11 },
  chipSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  chipTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 8, padding: 9, marginBottom: 8, fontSize: 14 },
  emptyContainer: { alignItems: 'center' },
  clearButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primaryDark, borderRadius: 10, minHeight: 44, paddingHorizontal: 14, marginBottom: 16 },
  clearButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  modalDismissArea: { flex: 1 },
  filterModal: { backgroundColor: colors.surface, borderTopLeftRadius: designTokens.radii.panel, borderTopRightRadius: designTokens.radii.panel, paddingHorizontal: designTokens.spacing.lg, paddingTop: 12, paddingBottom: 20, ...designTokens.elevation.card },
  filterScroll: { flexShrink: 1 },
  filterScrollContent: { paddingBottom: 8 },
  modalHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: colors.border, marginBottom: 12 },
  modalHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  closeModalButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dialogTitle: { color: colors.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.2 },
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
