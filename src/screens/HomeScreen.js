import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon as Ionicons, Pressable, SafeAreaView, ScrollView, Text, View } from '../components/AdaptiveUI';
import EmptyState from '../components/EmptyState';
import { useSalon } from '../services/SalonContext';
import { formatCurrency, getDateKey, getFinancialRecords } from '../services/financialReports';
import colors, { designTokens } from '../theme';

function Shortcut({ icon, title, description, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.shortcut} accessibilityRole="button">
      <View style={styles.shortcutIcon}><Ionicons name={icon} size={21} color={colors.primary} /></View>
      <View style={styles.shortcutCopy}>
        <Text style={styles.shortcutTitle}>{title}</Text>
        <Text style={styles.shortcutDescription}>{description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

function CalendarFeature({ monthEvents, nextEvent, monthLabel, onPress }) {
  const detail = nextEvent
    ? `Próximo: ${nextEvent.clientName} · ${new Date(nextEvent.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`
    : monthEvents.length
      ? 'Confira os atendimentos registrados neste mês'
      : 'Veja o mês e escolha um dia para consultar';

  return (
    <Pressable
      onPress={onPress}
      style={styles.calendarFeature}
      accessibilityRole="button"
      accessibilityLabel={`Abrir calendário de ${monthLabel}. ${monthEvents.length} agendamentos no mês.`}
    >
      <View style={styles.calendarFeatureIcon}>
        <Ionicons name="calendar" size={23} color={colors.primary} />
      </View>
      <View style={styles.calendarFeatureCopy}>
        <Text style={styles.calendarFeatureEyebrow}>CALENDÁRIO DO MÊS · {monthLabel}</Text>
        <Text style={styles.calendarFeatureTitle}>
          {monthEvents.length} {monthEvents.length === 1 ? 'agendamento' : 'agendamentos'}
        </Text>
        <Text style={styles.calendarFeatureDetail} numberOfLines={1}>{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.primary} />
    </Pressable>
  );
}

export default function HomeScreen({ navigation }) {
  const { appointments, services, preferences } = useSalon();
  const insets = useSafeAreaInsets();
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const todayKey = getDateKey(today);
  const monthRange = useMemo(() => ({
    start: new Date(year, month, 1),
    end: new Date(year, month + 1, 1),
  }), [year, month]);
  const monthEvents = useMemo(() => appointments
    .filter((appointment) => {
      const date = new Date(appointment.date);
      return date >= monthRange.start && date < monthRange.end;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date)), [appointments, monthRange]);
  const nextEvent = monthEvents.find((appointment) => (
    appointment.status === 'scheduled' && new Date(appointment.date) >= today
  ));
  const monthLabel = today.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const appointmentsById = useMemo(() => new Map(appointments.map((item) => [item.id, item])), [appointments]);
  const todayAppointments = useMemo(() => appointments
    .filter((appointment) => getDateKey(new Date(appointment.date)) === todayKey)
    .sort((a, b) => new Date(a.date) - new Date(b.date)), [appointments, todayKey]);
  const appointmentsToCome = todayAppointments.filter((item) => item.status !== 'completed').length;
  const paymentRecords = useMemo(() => getFinancialRecords(services, appointmentsById)
    .filter((service) => service.paidAmount !== null)
    .sort((a, b) => b.reportDate - a.reportDate), [services, appointmentsById]);
  const { recentPayments, monthlyRevenue } = useMemo(() => {
    return {
      recentPayments: paymentRecords.slice(0, 3),
      monthlyRevenue: paymentRecords
        .filter((payment) => payment.reportDate >= monthRange.start && payment.reportDate < monthRange.end)
        .reduce((sum, payment) => sum + payment.paidAmount, 0),
    };
  }, [paymentRecords, monthRange]);
  const greeting = today.getHours() < 12 ? 'Bom dia' : today.getHours() < 18 ? 'Boa tarde' : 'Boa noite';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(112, insets.bottom + 136) }]}>
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <Text style={styles.eyebrow}>{preferences.salonName}</Text>
            <Text style={styles.title}>{greeting}!</Text>
            <Text style={styles.dateText}>{today.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          </View>
          <View style={styles.logo}><Ionicons name="sparkles" size={23} color="#FFFFFF" /></View>
        </View>

        <View style={styles.summaryRow}>
          <Pressable onPress={() => navigation.navigate('Agenda')} style={[styles.summaryCard, styles.primarySummary]}>
            <Ionicons name="calendar-outline" size={20} color="#FFFFFF" />
            <Text style={styles.summaryNumber}>{todayAppointments.length}</Text>
            <Text style={styles.summaryLabel}>atendimentos hoje</Text>
            <Text style={styles.summaryDetail}>{appointmentsToCome} aguardando</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('Financial')} style={styles.summaryCard}>
            <Ionicons name="wallet-outline" size={20} color={colors.primary} />
            <Text style={styles.summaryRevenue}>{formatCurrency(monthlyRevenue)}</Text>
            <Text style={styles.summaryLabelDark}>receita registrada no mês</Text>
            <Text style={styles.summaryDetailDark}>{paymentRecords.length} pagamentos no histórico</Text>
          </Pressable>
        </View>

        <CalendarFeature
          monthEvents={monthEvents}
          nextEvent={nextEvent}
          monthLabel={monthLabel}
          onPress={() => navigation.navigate('Calendar')}
        />

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Acesso rápido</Text>
          <Text style={styles.sectionHint}>O que você precisa hoje?</Text>
        </View>
        <View style={styles.shortcuts}>
          <Shortcut
            icon="calendar-outline"
            title="Agenda do dia"
            description="Criar e acompanhar atendimentos"
            onPress={() => navigation.navigate('Agenda')}
          />
          <Shortcut
            icon="stats-chart-outline"
            title="Financeiro e resultados"
            description="Pagamentos, serviços e relatórios PDF"
            onPress={() => navigation.navigate('Financial')}
          />
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Pagamentos recentes</Text>
          <Pressable onPress={() => navigation.navigate('Financial')} accessibilityRole="button">
            <Text style={styles.link}>Ver financeiro</Text>
          </Pressable>
        </View>
        <View style={styles.paymentsCard}>
          {recentPayments.length === 0 ? (
            <EmptyState compact title="Nenhum pagamento registrado" message="Informe o valor ao concluir um atendimento." />
          ) : recentPayments.map((payment, index) => (
            <View key={payment.id} style={[styles.paymentRow, index > 0 && styles.paymentDivider]}>
              <View style={styles.paymentIcon}><Ionicons name="checkmark" size={16} color={colors.success} /></View>
              <View style={styles.paymentCopy}>
                <Text style={styles.paymentClient} numberOfLines={1}>{payment.clientName || 'Cliente'}</Text>
                <Text style={styles.paymentService} numberOfLines={1}>
                  {payment.name} · {payment.reportDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                </Text>
              </View>
              <Text style={styles.paymentAmount}>{formatCurrency(payment.paidAmount)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: designTokens.spacing.lg, paddingBottom: 112 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: designTokens.spacing.lg },
  headingCopy: { flex: 1, paddingRight: 12 },
  eyebrow: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  title: { color: colors.ink, fontSize: 28, lineHeight: 34, fontWeight: '800', marginTop: 2 },
  dateText: { color: colors.muted, fontSize: 14, marginTop: 3, textTransform: 'capitalize' },
  logo: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center' },
  summaryRow: { flexDirection: 'row', gap: designTokens.spacing.sm, marginBottom: designTokens.spacing.md },
  summaryCard: { flex: 1, minHeight: 144, padding: designTokens.spacing.md, borderRadius: designTokens.radii.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...designTokens.elevation.card },
  primarySummary: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  summaryNumber: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 7 },
  summaryLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 1 },
  summaryDetail: { color: '#F3D9DC', fontSize: 12, marginTop: 6 },
  summaryRevenue: { color: colors.primary, fontSize: 21, fontWeight: '800', marginTop: 9 },
  summaryLabelDark: { color: colors.ink, fontSize: 13, fontWeight: '700', marginTop: 1 },
  summaryDetailDark: { color: colors.muted, fontSize: 12, marginTop: 6 },
  calendarFeature: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: designTokens.radii.card,
    padding: designTokens.spacing.md,
    marginBottom: designTokens.spacing.lg,
    ...designTokens.elevation.card,
  },
  calendarFeatureIcon: {
    width: 46,
    height: 46,
    borderRadius: designTokens.radii.control,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: designTokens.spacing.md,
  },
  calendarFeatureCopy: { flex: 1, minWidth: 0, paddingRight: designTokens.spacing.sm },
  calendarFeatureEyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.45 },
  calendarFeatureTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: 2 },
  calendarFeatureDetail: { color: colors.muted, fontSize: 12, marginTop: 3 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 9, marginTop: 4 },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  sectionHint: { color: colors.muted, fontSize: 12 },
  link: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  shortcuts: { gap: 8, marginBottom: 20 },
  shortcut: { flexDirection: 'row', alignItems: 'center', minHeight: 68, paddingHorizontal: designTokens.spacing.md, borderRadius: designTokens.radii.control, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...designTokens.elevation.card },
  shortcutIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  shortcutCopy: { flex: 1 },
  shortcutTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  shortcutDescription: { color: colors.muted, fontSize: 12, marginTop: 3 },
  paymentsCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: designTokens.radii.card, paddingHorizontal: designTokens.spacing.md, ...designTokens.elevation.card },
  paymentRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 9 },
  paymentDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  paymentIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  paymentCopy: { flex: 1 },
  paymentClient: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  paymentService: { color: colors.muted, fontSize: 12, marginTop: 3 },
  paymentAmount: { color: colors.success, fontSize: 13, fontWeight: '800' },
});
