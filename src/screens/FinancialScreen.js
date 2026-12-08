import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { ActivityIndicator, Icon as Ionicons, Pressable, SafeAreaView, ScrollView, Text, View } from '../components/AdaptiveUI';
import ClientAvatar from '../components/ClientAvatar';
import EmptyState from '../components/EmptyState';
import { useSalon } from '../services/SalonContext';
import { useAppearance } from '../services/AppearanceContext';
import {
  formatCurrency,
  formatPeriodLabel,
  getFinancialRecords,
  getPeriodRange,
  shiftPeriodDate,
} from '../services/financialReports';
import colors from '../theme';

const periods = [
  { label: 'Mês', value: 'month' },
  { label: 'Semana', value: 'week' },
  { label: 'Ano', value: 'year' },
];

function groupBy(records, keyFor, amountFor = () => 0, labelFor = keyFor) {
  const grouped = new Map();
  records.forEach((record) => {
    const key = keyFor(record) || 'Não informado';
    const item = grouped.get(key) || { name: labelFor(record) || 'Não informado', count: 0, amount: 0 };
    item.count += 1;
    item.amount += amountFor(record);
    grouped.set(key, item);
  });
  return [...grouped.values()].sort((a, b) => b.amount - a.amount || b.count - a.count);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function reportDateLabel(date) {
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function FinancialScreen() {
  const { services, appointments, clients, preferences } = useSalon();
  const { colors: palette } = useAppearance();
  const [period, setPeriod] = useState('month');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const range = useMemo(() => getPeriodRange(period, anchorDate), [period, anchorDate]);
  const clientsById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const records = useMemo(
    () => getFinancialRecords(services, new Map(appointments.map((item) => [item.id, item])), range)
      .map((service) => ({
        ...service,
        client: clientsById.get(service.clientId),
        clientName: clientsById.get(service.clientId)?.name || service.clientName || 'Cliente',
      })),
    [services, appointments, range, clientsById],
  );
  const paidRecords = useMemo(() => records.filter((service) => service.paidAmount !== null), [records]);
  const revenue = paidRecords.reduce((sum, service) => sum + service.paidAmount, 0);
  const averageTicket = paidRecords.length ? revenue / paidRecords.length : 0;
  const methods = groupBy(paidRecords, (service) => service.paymentMethod || 'Não informado', (service) => service.paidAmount);
  const topClients = groupBy(
    paidRecords,
    (service) => service.clientId || service.clientName || 'Cliente',
    (service) => service.paidAmount,
    (service) => service.clientName || 'Cliente',
  ).slice(0, 5);
  const popularServices = groupBy(records, (service) => service.name || 'Serviço').slice(0, 5);
  const sortedRecords = [...records].sort((a, b) => b.reportDate - a.reportDate);
  const periodLabel = formatPeriodLabel(period, range);
  const maxMethodAmount = Math.max(...methods.map((item) => item.amount), 1);
  const maxClientAmount = Math.max(...topClients.map((item) => item.amount), 1);
  const maxServiceCount = Math.max(...popularServices.map((item) => item.count), 1);

  const movePeriod = (direction) => setAnchorDate((current) => shiftPeriodDate(period, current, direction));

  const exportReport = async () => {
    if (Platform.OS === 'web') {
      setError('A exportação em PDF está disponível no app Android ou iOS.');
      return;
    }
    setExporting(true);
    setError('');
    try {
      const paymentRows = paidRecords.map((service) => `
        <tr>
          <td>${escapeHtml(reportDateLabel(service.reportDate))}</td>
          <td>${escapeHtml(service.clientName || 'Cliente')}</td>
          <td>${escapeHtml(service.name || 'Serviço')}</td>
          <td>${escapeHtml(service.paymentMethod || 'Não informado')}</td>
          <td class="money">${escapeHtml(formatCurrency(service.paidAmount))}</td>
        </tr>`).join('');
      const methodRows = methods.map((item) => `
        <tr><td>${escapeHtml(item.name)}</td><td>${item.count}</td><td class="money">${escapeHtml(formatCurrency(item.amount))}</td></tr>`).join('');
      const serviceRows = popularServices.map((item) => `
        <tr><td>${escapeHtml(item.name)}</td><td>${item.count}</td></tr>`).join('');
      const html = `
        <!doctype html>
        <html lang="pt-BR">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <style>
            body { font-family: Arial, sans-serif; color: #302717; padding: 28px; }
            h1 { color: ${palette.primaryDark}; margin-bottom: 4px; }
            h2 { color: ${palette.primaryDark}; font-size: 17px; margin: 24px 0 8px; }
            p { color: #655638; margin-top: 0; }
            .summary { border: 1px solid #D8C8A3; border-radius: 10px; padding: 14px; margin: 18px 0; }
            .total { color: #376649; font-size: 24px; font-weight: bold; }
            table { border-collapse: collapse; width: 100%; font-size: 11px; }
            th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #D8C8A3; }
            th { background: #F3E9D1; color: ${palette.primaryDark}; }
            .money { text-align: right; white-space: nowrap; }
            .empty { color: #655638; font-style: italic; }
          </style>
        </head>
        <body>
          <h1>${escapeHtml(preferences.salonName || 'Relatório do salão')}</h1>
          <p>Relatório financeiro · ${escapeHtml(periodLabel)} · gerado em ${escapeHtml(reportDateLabel(new Date()))}</p>
          <div class="summary">
            <div>Faturamento registrado</div>
            <div class="total">${escapeHtml(formatCurrency(revenue))}</div>
            <div>${paidRecords.length} pagamentos · tíquete médio ${escapeHtml(formatCurrency(averageTicket))}</div>
          </div>
          <h2>Pagamentos por forma</h2>
          ${methodRows ? `<table><thead><tr><th>Forma</th><th>Pagamentos</th><th class="money">Total</th></tr></thead><tbody>${methodRows}</tbody></table>` : '<p class="empty">Nenhum pagamento informado no período.</p>'}
          <h2>Serviços mais realizados</h2>
          ${serviceRows ? `<table><thead><tr><th>Serviço</th><th>Atendimentos</th></tr></thead><tbody>${serviceRows}</tbody></table>` : '<p class="empty">Nenhum serviço registrado no período.</p>'}
          <h2>Detalhamento dos pagamentos</h2>
          ${paymentRows ? `<table><thead><tr><th>Data</th><th>Cliente</th><th>Serviço</th><th>Forma</th><th class="money">Valor</th></tr></thead><tbody>${paymentRows}</tbody></table>` : '<p class="empty">Nenhum pagamento informado no período.</p>'}
        </body>
        </html>`;
      const file = await Print.printToFileAsync({ html });
      if (!file?.uri) throw new Error('O PDF foi gerado sem um endereço de arquivo válido.');
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) throw new Error('PDF gerado, mas o compartilhamento não está disponível neste aparelho.');
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Relatório financeiro · ${periodLabel}`,
        UTI: 'com.adobe.pdf',
      });
    } catch (exportError) {
      setError(exportError.message || 'Não foi possível gerar ou compartilhar o relatório PDF.');
    } finally {
      setExporting(false);
    }
  };

  const renderBreakdown = (items, maxValue, mode) => (
    items.length === 0 ? (
      <EmptyState compact title="Sem dados no período" message="Os valores aparecem quando serviços e pagamentos são registrados." />
    ) : items.map((item) => {
      const value = mode === 'count' ? item.count : item.amount;
      const width = `${Math.max(4, value / maxValue * 100)}%`;
      return (
        <View key={item.name} style={styles.breakdownItem}>
          <View style={styles.breakdownHeading}>
            <Text style={styles.breakdownName} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.breakdownValue}>
              {mode === 'count' ? `${item.count} ${item.count === 1 ? 'serviço' : 'serviços'}` : formatCurrency(item.amount)}
            </Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, mode === 'count' && styles.serviceBar, { width }]} />
          </View>
          {mode !== 'count' && <Text style={styles.breakdownCount}>{item.count} {item.count === 1 ? 'pagamento' : 'pagamentos'}</Text>}
        </View>
      );
    })
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>RESULTADOS DO SALÃO</Text>
          <Text style={styles.subtitle}>Pagamentos e serviços registrados no app.</Text>
        </View>

        <View style={styles.periodSelector}>
          {periods.map((option) => (
            <Pressable
              key={option.value}
              onPress={() => setPeriod(option.value)}
              style={[styles.periodButton, period === option.value && styles.periodSelected]}
              accessibilityRole="button"
              accessibilityState={{ selected: period === option.value }}
            >
              <Text style={[styles.periodText, period === option.value && styles.periodTextSelected]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.rangeControls}>
          <Pressable onPress={() => movePeriod(-1)} style={styles.rangeArrow} accessibilityRole="button" accessibilityLabel="Período anterior">
            <Ionicons name="chevron-back" size={19} color={colors.primary} />
          </Pressable>
          <Text style={styles.rangeLabel}>{periodLabel}</Text>
          <Pressable onPress={() => movePeriod(1)} style={styles.rangeArrow} accessibilityRole="button" accessibilityLabel="Próximo período">
            <Ionicons name="chevron-forward" size={19} color={colors.primary} />
          </Pressable>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryCaption}>Faturamento informado</Text>
          <Text style={styles.revenue}>{formatCurrency(revenue)}</Text>
          <View style={styles.summaryStats}>
            <View>
              <Text style={styles.summaryValue}>{paidRecords.length}</Text>
              <Text style={styles.summaryLabel}>pagamentos</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View>
              <Text style={styles.summaryValue}>{formatCurrency(averageTicket)}</Text>
              <Text style={styles.summaryLabel}>tíquete médio</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View>
              <Text style={styles.summaryValue}>{records.length}</Text>
              <Text style={styles.summaryLabel}>serviços</Text>
            </View>
          </View>
        </View>

        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Pressable onPress={exportReport} disabled={exporting} style={[styles.exportButton, exporting && styles.disabled]} accessibilityRole="button">
          {exporting
            ? <ActivityIndicator color="#FFFFFF" />
            : <Ionicons name="document-text-outline" size={19} color="#FFFFFF" />}
          <Text style={styles.exportText}>{exporting ? 'Gerando PDF...' : `Exportar relatório · ${period === 'month' ? 'mês' : period === 'week' ? 'semana' : 'ano'}`}</Text>
        </Pressable>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pagamentos por forma</Text>
          <View style={styles.sectionCard}>{renderBreakdown(methods, maxMethodAmount, 'amount')}</View>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Valores por cliente</Text>
          <View style={styles.sectionCard}>{renderBreakdown(topClients, maxClientAmount, 'amount')}</View>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Serviços mais realizados</Text>
          <View style={styles.sectionCard}>{renderBreakdown(popularServices, maxServiceCount, 'count')}</View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Registros do período</Text>
          {sortedRecords.length === 0 ? (
            <View style={styles.sectionCard}>
              <EmptyState compact title="Nenhum serviço registrado" message="Os atendimentos concluídos aparecerão aqui." />
            </View>
          ) : sortedRecords.slice(0, 12).map((service) => {
            const amount = service.paidAmount;
            return (
              <View key={service.id} style={styles.recordRow}>
                <ClientAvatar client={service.client} name={service.clientName} size={38} />
                <View style={styles.recordCopy}>
                  <Text style={styles.recordName} numberOfLines={1}>{service.name || 'Serviço'}</Text>
                  <Text style={styles.recordMeta} numberOfLines={1}>
                    {service.clientName || 'Cliente'} · {service.reportDate.toLocaleDateString('pt-BR')}
                    {service.paymentMethod ? ` · ${service.paymentMethod}` : ''}
                  </Text>
                </View>
                <Text style={[styles.recordAmount, amount === null && styles.notPaid]} numberOfLines={1}>{amount === null ? '—' : formatCurrency(amount)}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 15, paddingTop: 10, paddingBottom: 30 },
  heading: { marginBottom: 13 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 3 },
  periodSelector: { flexDirection: 'row', backgroundColor: colors.soft, borderRadius: 12, padding: 3, marginBottom: 8 },
  periodButton: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  periodSelected: { backgroundColor: colors.primaryDark },
  periodText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  periodTextSelected: { color: '#FFFFFF' },
  rangeControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 },
  rangeArrow: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  rangeLabel: { color: colors.ink, fontSize: 15, fontWeight: '700', textTransform: 'capitalize' },
  summaryCard: { backgroundColor: colors.primaryDark, borderRadius: 16, padding: 16, marginBottom: 11 },
  summaryCaption: { color: '#F3D9DC', fontSize: 13, fontWeight: '600' },
  revenue: { color: '#FFFFFF', fontSize: 29, fontWeight: '800', marginTop: 2 },
  summaryStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 15, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.3)' },
  summaryValue: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  summaryLabel: { color: '#F3D9DC', fontSize: 10, marginTop: 3 },
  summaryDivider: { width: StyleSheet.hairlineWidth, height: 31, backgroundColor: 'rgba(255,255,255,0.35)' },
  error: { color: colors.danger, backgroundColor: colors.soft, borderRadius: 9, padding: 10, marginBottom: 9, fontSize: 13, lineHeight: 18 },
  exportButton: { minHeight: 48, borderRadius: 12, backgroundColor: colors.primaryDark, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 9 },
  exportText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.65 },
  section: { marginTop: 13 },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  sectionCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 5 },
  breakdownItem: { paddingVertical: 9 },
  breakdownHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 5 },
  breakdownName: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: '700' },
  breakdownValue: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  barTrack: { height: 7, borderRadius: 4, backgroundColor: colors.soft, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4, backgroundColor: colors.primary },
  serviceBar: { backgroundColor: colors.success },
  breakdownCount: { color: colors.muted, fontSize: 11, marginTop: 4 },
  recordRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 10, marginBottom: 7 },
  recordCopy: { flex: 1, minWidth: 0 },
  recordName: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  recordMeta: { color: colors.muted, fontSize: 11, marginTop: 3 },
  recordAmount: { flexShrink: 1, color: colors.success, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  notPaid: { color: colors.muted, fontWeight: '600' },
});
