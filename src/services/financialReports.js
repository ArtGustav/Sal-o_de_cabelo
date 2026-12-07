import { toCurrencyNumber } from './currency';

export { formatCurrency } from './currency';

export function getServiceAmount(service) {
  return toCurrencyNumber(service?.amountPaid);
}

export function getServiceDate(service, appointmentsById = new Map()) {
  const completedAt = service?.completedAt ? new Date(service.completedAt) : null;
  if (completedAt && Number.isFinite(completedAt.getTime())) return completedAt;
  const appointmentDate = new Date(appointmentsById.get(service?.appointmentId)?.date);
  return Number.isFinite(appointmentDate.getTime()) ? appointmentDate : null;
}

export function getFinancialRecords(services, appointmentsById = new Map(), range) {
  return services
    .map((service) => ({
      ...service,
      reportDate: getServiceDate(service, appointmentsById),
      paidAmount: getServiceAmount(service),
    }))
    .filter(({ reportDate }) => reportDate
      && (!range || (reportDate >= range.start && reportDate < range.end)));
}

export function getDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getPeriodRange(period, anchorDate) {
  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth();
  if (period === 'week') {
    const start = new Date(year, month, anchorDate.getDate());
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start, end };
  }
  if (period === 'year') {
    return { start: new Date(year, 0, 1), end: new Date(year + 1, 0, 1) };
  }
  return { start: new Date(year, month, 1), end: new Date(year, month + 1, 1) };
}

export function getServicesInPeriod(services, appointmentsById, range) {
  return getFinancialRecords(services, appointmentsById, range);
}

export function formatPeriodLabel(period, range) {
  if (period === 'year') return String(range.start.getFullYear());
  if (period === 'week') {
    const lastDay = new Date(range.end);
    lastDay.setDate(lastDay.getDate() - 1);
    const first = range.start.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
    const last = lastDay.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
    return `${first} – ${last}`;
  }
  return range.start.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

export function shiftPeriodDate(period, date, direction) {
  if (period === 'week') {
    const shifted = new Date(date);
    shifted.setDate(shifted.getDate() + direction * 7);
    return shifted;
  }
  const targetYear = date.getFullYear() + (period === 'year' ? direction : 0);
  const targetMonth = date.getMonth() + (period === 'month' ? direction : 0);
  const normalized = new Date(targetYear, targetMonth, 1);
  const finalDay = new Date(normalized.getFullYear(), normalized.getMonth() + 1, 0).getDate();
  return new Date(normalized.getFullYear(), normalized.getMonth(), Math.min(date.getDate(), finalDay));
}
