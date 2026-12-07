import React, { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from './AdaptiveUI';
import { formatCurrencyInput, parseCurrencyInput, unformatCurrencyInput } from '../services/currency';
import colors, { designTokens } from '../theme';

const paymentMethods = ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Outro'];

function formatLocalDate(value) {
  const date = value ? new Date(value) : new Date();
  const pad = (part) => String(part).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseLocalDate(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, dayText, monthText, yearText, hourText, minuteText] = match;
  const parts = [Number(dayText), Number(monthText), Number(yearText), Number(hourText), Number(minuteText)];
  const date = new Date(parts[2], parts[1] - 1, parts[0], parts[3], parts[4]);
  return date.getFullYear() === parts[2]
    && date.getMonth() === parts[1] - 1
    && date.getDate() === parts[0]
    && date.getHours() === parts[3]
    && date.getMinutes() === parts[4]
    ? date
    : null;
}

function parseOptionalNumber(value, label, { integer = false } = {}) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0 || (integer && (!Number.isInteger(parsed) || parsed === 0))) {
    throw new Error(integer ? `${label} deve ser um inteiro positivo.` : `${label} deve ser um valor igual ou maior que zero.`);
  }
  return parsed;
}

export default function ClientServiceModal({ visible, clientName, service, onClose, onSave }) {
  const [name, setName] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [amount, setAmount] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [amountPaidEdited, setAmountPaidEdited] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(service?.name || '');
    setDateTime(formatLocalDate(service?.completedAt));
    setAmount(formatCurrencyInput(service?.amount));
    setAmountPaid(formatCurrencyInput(service?.amountPaid));
    setAmountPaidEdited(Boolean(service));
    setDurationMinutes(service?.durationMinutes == null ? '' : String(service.durationMinutes));
    setPaymentMethod(service?.paymentMethod || '');
    setNotes(service?.notes || '');
    setError('');
  }, [visible, service]);

  const changeAmount = (value) => {
    setAmount(value);
    if (!amountPaidEdited) setAmountPaid(value);
  };

  const blurAmount = () => {
    setAmount(formatCurrencyInput(amount));
    if (!amountPaidEdited) setAmountPaid(formatCurrencyInput(amount));
  };

  const changeAmountPaid = (value) => {
    setAmountPaidEdited(true);
    setAmountPaid(value);
  };

  const submit = async () => {
    if (!name.trim()) {
      setError('Informe o nome do serviço.');
      return;
    }
    const date = parseLocalDate(dateTime);
    if (!date) {
      setError('Confira a data e o horário. Use DD/MM/AAAA HH:mm.');
      return;
    }
    let parsedAmount;
    let parsedAmountPaid;
    let parsedDuration;
    try {
      const parsedServiceAmount = parseCurrencyInput(amount);
      const parsedReceivedAmount = parseCurrencyInput(amountPaid);
      if (!parsedServiceAmount.valid) throw new Error('O valor do serviço deve estar no formato R$ 120,00.');
      if (!parsedReceivedAmount.valid) throw new Error('O valor pago deve estar no formato R$ 80,00.');
      parsedAmount = parsedServiceAmount.amount;
      parsedAmountPaid = parsedReceivedAmount.amount;
      parsedDuration = parseOptionalNumber(durationMinutes, 'A duração', { integer: true });
    } catch (validationError) {
      setError(validationError.message);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        completedAt: date.toISOString(),
        amount: parsedAmount,
        amountPaid: parsedAmountPaid,
        durationMinutes: parsedDuration,
        paymentMethod,
        notes: notes.trim(),
      });
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar o serviço.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={styles.sheet}>
              <View style={styles.headingRow}>
                <View style={styles.headingCopy}>
                  <Text style={styles.eyebrow}>{service ? 'HISTÓRICO DE SERVIÇOS' : 'NOVO REGISTRO'}</Text>
                  <Text style={styles.heading}>{service ? 'Editar serviço' : 'Adicionar serviço'}</Text>
                  <Text style={styles.subtitle} numberOfLines={1}>{clientName}</Text>
                </View>
                <Pressable onPress={onClose} disabled={saving} style={styles.closeButton} accessibilityLabel="Fechar serviço">
                  <Text style={styles.closeText}>×</Text>
                </Pressable>
              </View>
              <ScrollView style={styles.formScroll} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
                <Text style={styles.label}>Serviço</Text>
                <TextInput value={name} onChangeText={setName} style={styles.input} maxLength={100} accessibilityLabel="Nome do serviço" />
                <Text style={styles.label}>Data e horário</Text>
                <TextInput
                  value={dateTime}
                  onChangeText={setDateTime}
                  style={styles.input}
                  placeholder="DD/MM/AAAA HH:mm"
                  placeholderTextColor={colors.muted}
                  keyboardType="numbers-and-punctuation"
                  maxLength={16}
                  accessibilityLabel="Data e horário do serviço"
                />
                <Text style={styles.hint}>Exemplo: 05/12/2026 14:30</Text>
                <View style={styles.moneyRow}>
                  <View style={styles.moneyField}>
                    <Text style={styles.label}>Valor (R$)</Text>
                    <TextInput value={amount} onChangeText={changeAmount} onFocus={() => setAmount(unformatCurrencyInput(amount))} onBlur={blurAmount} style={styles.input} keyboardType="decimal-pad" placeholder="Não informado" placeholderTextColor={colors.muted} accessibilityLabel="Valor do serviço" />
                  </View>
                  <View style={styles.moneyField}>
                    <Text style={styles.label}>Valor pago (R$)</Text>
                    <TextInput value={amountPaid} onChangeText={changeAmountPaid} onFocus={() => setAmountPaid(unformatCurrencyInput(amountPaid))} onBlur={() => setAmountPaid(formatCurrencyInput(amountPaid))} style={styles.input} keyboardType="decimal-pad" placeholder="Não informado" placeholderTextColor={colors.muted} accessibilityLabel="Valor pago" />
                  </View>
                </View>
                <Text style={styles.label}>Duração (minutos)</Text>
                <TextInput value={durationMinutes} onChangeText={setDurationMinutes} style={styles.input} keyboardType="number-pad" placeholder="Não informada" placeholderTextColor={colors.muted} accessibilityLabel="Duração em minutos" />
                <Text style={styles.label}>Forma de pagamento</Text>
                <View style={styles.options}>
                  {paymentMethods.map((method) => (
                    <Pressable
                      key={method}
                      onPress={() => setPaymentMethod(paymentMethod === method ? '' : method)}
                      style={[styles.option, paymentMethod === method && styles.optionSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: paymentMethod === method }}
                    >
                      <Text style={[styles.optionText, paymentMethod === method && styles.optionTextSelected]}>{method}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>Observações</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  style={[styles.input, styles.notesInput]}
                  multiline
                  textAlignVertical="top"
                  accessibilityLabel="Observações do serviço"
                />
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <Pressable onPress={submit} disabled={saving} style={[styles.submitButton, saving && styles.disabled]}>
                  {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Salvar serviço</Text>}
                </Pressable>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(24, 16, 20, 0.48)' },
  safeArea: { flex: 1, maxHeight: '94%', justifyContent: 'flex-end' },
  keyboard: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '100%', backgroundColor: colors.background, borderTopLeftRadius: designTokens.radii.panel, borderTopRightRadius: designTokens.radii.panel, paddingHorizontal: designTokens.spacing.lg, paddingTop: designTokens.spacing.md, paddingBottom: 8, ...designTokens.elevation.card },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: designTokens.spacing.sm },
  headingCopy: { flex: 1, paddingRight: 8 },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  heading: { color: colors.ink, fontSize: 21, fontWeight: '800', marginTop: 2 },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 2 },
  closeButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  closeText: { color: colors.primary, fontSize: 30, lineHeight: 32 },
  formScroll: { flexShrink: 1 },
  form: { paddingBottom: 14 },
  label: { color: colors.ink, fontSize: 14, fontWeight: '700', marginTop: designTokens.spacing.md, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: designTokens.radii.control, paddingHorizontal: designTokens.spacing.md, paddingVertical: 11, color: colors.ink, fontSize: 15 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 5 },
  moneyRow: { flexDirection: 'row', gap: 8 },
  moneyField: { flex: 1, minWidth: 0 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: designTokens.radii.pill, paddingHorizontal: 11, paddingVertical: 9 },
  optionSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  optionText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  optionTextSelected: { color: '#FFFFFF' },
  notesInput: { minHeight: 72, textAlignVertical: 'top' },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 10, padding: 10, marginTop: 12, fontSize: 14, lineHeight: 19 },
  submitButton: { minHeight: 50, backgroundColor: colors.primaryDark, borderRadius: designTokens.radii.control, alignItems: 'center', justifyContent: 'center', marginTop: designTokens.spacing.lg },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.65 },
});
