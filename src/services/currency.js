const formatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function parseCurrencyInput(value) {
  if (value === null || value === undefined || value === '') {
    return { amount: null, valid: true };
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0
      ? { amount: value, valid: true }
      : { amount: null, valid: false };
  }

  const input = String(value).trim().replace(/^R\$\s*/i, '').replace(/[\s\u00a0]/g, '');
  if (!input) return { amount: null, valid: true };

  const brazilianFormat = /^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{0,2})?$/;
  const decimalDotFormat = /^\d+\.\d{1,2}$/;
  const valid = input.includes(',')
    ? brazilianFormat.test(input)
    : brazilianFormat.test(input) || decimalDotFormat.test(input);
  if (!valid) return { amount: null, valid: false };

  const normalized = input.includes(',')
    ? input.replace(/\./g, '').replace(',', '.')
    : brazilianFormat.test(input) && input.includes('.')
      ? input.replace(/\./g, '')
      : input;
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0
    ? { amount, valid: true }
    : { amount: null, valid: false };
}

export function toCurrencyNumber(value) {
  const parsed = parseCurrencyInput(value);
  return parsed.valid ? parsed.amount : null;
}

export function formatCurrency(value) {
  const parsed = parseCurrencyInput(value);
  return parsed.valid ? formatter.format(parsed.amount ?? 0) : '—';
}

export function formatCurrencyInput(value) {
  const parsed = parseCurrencyInput(value);
  if (!parsed.valid) return String(value ?? '');
  return parsed.amount === null ? '' : formatCurrency(parsed.amount);
}

export function unformatCurrencyInput(value) {
  const parsed = parseCurrencyInput(value);
  if (!parsed.valid || parsed.amount === null) return String(value ?? '');
  return parsed.amount.toLocaleString('pt-BR', {
    useGrouping: false,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
