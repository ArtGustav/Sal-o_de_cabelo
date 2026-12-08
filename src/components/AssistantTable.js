import React from 'react';
import { StyleSheet } from 'react-native';
import { ScrollView, Text, View } from './AdaptiveUI';
import colors from '../theme';

const statusLabels = {
  scheduled: 'Agendado',
  completed: 'Concluído',
  cancelled: 'Cancelado',
  canceled: 'Cancelado',
  pending: 'Pendente',
  confirmed: 'Confirmado',
  in_progress: 'Em andamento',
  'no-show': 'Não compareceu',
};

const headerLabels = {
  amount: 'Valor',
  amountpaid: 'Valor recebido',
  appointment: 'Agendamento',
  client: 'Cliente',
  clientconfirmed: 'Cliente confirmou?',
  clientname: 'Cliente',
  dataconclusao: 'Conclusão',
  datadeconc: 'Conclusão',
  datadeconclusao: 'Conclusão',
  datadeconclus: 'Conclusão',
  datafinalizacao: 'Conclusão',
  completedat: 'Data do serviço',
  date: 'Data e horário',
  durationminutes: 'Duração (min)',
  name: 'Serviço',
  paymentmethod: 'Forma de pagamento',
  service: 'Serviço',
  status: 'Situação',
};

function normalizeLabel(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isInternalIdHeader(value) {
  const label = normalizeLabel(value);
  return label === 'id'
    || label === 'identificador'
    || label.endsWith('id')
    || /^id(?:do|da|de|para|cliente|agendamento|servico|foto|atendimento|registro|pagamento|appointment|service|client|photo)/.test(label)
    || label.startsWith('identificador');
}

function formatIsoDate(value) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return value.includes('T')
    ? date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')
    : date.toLocaleDateString('pt-BR');
}

export function formatAssistantText(value) {
  return String(value || '')
    .replace(/\b\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/g, formatIsoDate)
    .replace(/\bappointment-[a-z0-9_-]+\b/gi, 'agendamento')
    .replace(/\bservice-photo-[a-z0-9_-]+\b/gi, 'serviço')
    .replace(/\bservice-[a-z0-9_-]+\b/gi, 'serviço')
    .replace(/\bclient-[a-z0-9_-]+\b/gi, 'cliente')
    .replace(/\bscheduled\b/gi, 'agendado')
    .replace(/\bcompleted\b/gi, 'concluído')
    .replace(/\b(?:cancelled|canceled)\b/gi, 'cancelado')
    .replace(/\bpending\b/gi, 'pendente')
    .replace(/\bconfirmed\b/gi, 'confirmado')
    .replace(/\bin_progress\b/gi, 'em andamento')
    .replace(/\bno-show\b/gi, 'não compareceu')
    .replace(/\bfalse\b/gi, 'não')
    .replace(/\btrue\b/gi, 'sim')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n')
    .replace(/[ \t]+([,.!?;:])/g, '$1')
    .trim();
}

function formatCell(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  const text = formatAssistantText(value);
  return text === 'false' ? '—' : text;
}

export default function AssistantTable({ table }) {
  if (!table || !Array.isArray(table.headers) || !Array.isArray(table.rows)) return null;

  const columns = table.headers
    .map((header, index) => ({ index, header: String(header), label: headerLabels[normalizeLabel(header)] || String(header) }))
    .filter((column) => !isInternalIdHeader(column.header));
  if (!columns.length) return null;

  const rows = table.rows.map((row) => columns.map(({ index }) => formatCell(row[index])));
  const widths = columns.map((column, columnIndex) => {
    const values = [column.label, ...rows.map((row) => row[columnIndex])];
    const longest = values.reduce((max, value) => Math.max(max, ...String(value).split('\n').map((line) => line.length)), 0);
    const headerWidth = column.label.length * 7.5 + 24;
    return Math.min(280, Math.max(112, headerWidth, longest * 7 + 18));
  });
  const tableWidth = widths.reduce((total, width) => total + width, 0);

  return (
    <View style={styles.container}>
      {!!table.title && <Text style={styles.title}>{formatAssistantText(table.title)}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator nestedScrollEnabled>
        <View style={[styles.table, { width: tableWidth }]}>
          <View style={styles.row}>
            {columns.map((column, index) => (
              <Text
                key={`header-${column.index}`}
                style={[styles.cell, styles.headerCell, { width: widths[index] }]}
                numberOfLines={2}
                accessibilityLabel={column.header}
              >
                {formatAssistantText(column.label)}
              </Text>
            ))}
          </View>
          {rows.map((row, rowIndex) => (
            <View key={`row-${rowIndex}`} style={[styles.row, rowIndex % 2 === 1 && styles.alternateRow]}>
              {row.map((cell, columnIndex) => (
                <Text key={`cell-${rowIndex}-${columns[columnIndex].index}`} style={[styles.cell, { width: widths[columnIndex] }]}>
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', backgroundColor: colors.background, borderRadius: 10, padding: 7, marginTop: 6, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: 5 },
  table: { flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  alternateRow: { backgroundColor: colors.surface },
  cell: { flexShrink: 0, color: colors.ink, fontSize: 12, lineHeight: 17, paddingHorizontal: 7, paddingVertical: 6 },
  headerCell: { color: colors.primary, fontWeight: '800', borderBottomWidth: 1, borderBottomColor: colors.border },
});
