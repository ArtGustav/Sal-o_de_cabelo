import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from './AdaptiveUI';
import { formatCurrencyInput, parseCurrencyInput, unformatCurrencyInput } from '../services/currency';
import colors from '../theme';

const paymentMethods = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'A definir'];

function formatLocalDate(value) {
  const date = value ? new Date(value) : new Date();
  const pad = (part) => String(part).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseLocalDate(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, dayText, monthText, yearText, hourText, minuteText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(year, month - 1, day, hour, minute);
  if (
    date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day
    || date.getHours() !== hour || date.getMinutes() !== minute
  ) return null;
  return date;
}

export default function AppointmentFormModal({ visible, appointment, clients, onClose, onSave }) {
  const [clientId, setClientId] = useState('');
  const [service, setService] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('A definir');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setClientId(appointment?.clientId || clients[0]?.id || '');
    setService(appointment?.service || '');
    setDateTime(formatLocalDate(appointment?.date));
    const savedAmount = appointment?.amount ?? appointment?.serviceDetails?.amount;
    setAmount(formatCurrencyInput(savedAmount));
    setPaymentMethod(appointment?.paymentMethod || appointment?.serviceDetails?.paymentMethod || 'A definir');
    setNotes(appointment?.notes || '');
    setError('');
  }, [visible, appointment, clients]);

  const submit = async () => {
    const client = clients.find((item) => item.id === clientId);
    const date = parseLocalDate(dateTime);
    const parsedAmount = parseCurrencyInput(amount);
    if (!client) {
      setError('Selecione uma cliente antes de salvar.');
      return;
    }
    if (!service.trim()) {
      setError('Informe qual serviço será realizado.');
      return;
    }
    if (!date) {
      setError('Confira a data e o horário. Use DD/MM/AAAA HH:mm.');
      return;
    }
    if (!parsedAmount.valid) {
      setError('Informe um valor válido, como 120,00. Deixe em branco se ainda não estiver definido.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const result = await onSave({
        clientId: client.id,
        clientName: client.name,
        service: service.trim(),
        date: date.toISOString(),
        amount: parsedAmount.amount,
        paymentMethod,
        status: appointment?.status || 'scheduled',
        notes: notes.trim(),
      });
      onClose();
      if (result?.notificationWarning) {
        Alert.alert('Agendamento salvo', result.notificationWarning);
      }
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar o agendamento. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const availablePaymentMethods = paymentMethods.includes(paymentMethod)
    ? paymentMethods
    : [paymentMethod, ...paymentMethods];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={styles.sheet}>
              <View style={styles.headingRow}>
                <View>
                  <Text style={styles.eyebrow}>AGENDA</Text>
                  <Text style={styles.heading}>{appointment ? 'Editar agendamento' : 'Novo agendamento'}</Text>
                </View>
                <Pressable onPress={onClose} disabled={saving} style={styles.closeButton} accessibilityLabel="Fechar formulário">
                  <Text style={styles.closeText}>×</Text>
                </Pressable>
              </View>
              <ScrollView style={styles.formScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
                <Text style={styles.label}>Cliente</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.clientChoices}>
                  {clients.map((client) => (
                    <Pressable
                      key={client.id}
                      onPress={() => setClientId(client.id)}
                      style={[styles.clientChip, clientId === client.id && styles.clientChipSelected]}
                    >
                      <Text style={[styles.clientChipText, clientId === client.id && styles.clientChipTextSelected]}>{client.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <Text style={styles.label}>Serviço</Text>
                <TextInput value={service} onChangeText={setService} placeholder="Ex.: Escova" style={styles.input} placeholderTextColor={colors.muted} returnKeyType="next" />

                <Text style={styles.label}>Data e horário</Text>
                <TextInput
                  value={dateTime}
                  onChangeText={setDateTime}
                  placeholder="DD/MM/AAAA HH:mm"
                  style={styles.input}
                  placeholderTextColor={colors.muted}
                  keyboardType="numbers-and-punctuation"
                  maxLength={16}
                />
                <Text style={styles.hint}>Exemplo: 05/12/2026 14:30</Text>

                <Text style={styles.label}>Valor previsto (R$)</Text>
                <TextInput
                  value={amount}
                  onChangeText={setAmount}
                  onFocus={() => setAmount(unformatCurrencyInput(amount))}
                  onBlur={() => setAmount(formatCurrencyInput(amount))}
                  placeholder="Ex.: 120,00"
                  style={styles.input}
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  maxLength={18}
                  accessibilityLabel="Valor previsto do atendimento"
                />
                <Text style={styles.hint}>Deixe em branco se o valor ainda não estiver definido.</Text>

                <Text style={styles.label}>Forma de pagamento</Text>
                <View style={styles.paymentOptions}>
                  {availablePaymentMethods.map((method) => (
                    <Pressable
                      key={method}
                      onPress={() => setPaymentMethod(method)}
                      style={[styles.paymentOption, paymentMethod === method && styles.paymentOptionSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: paymentMethod === method }}
                      accessibilityLabel={`Forma de pagamento: ${method}`}
                    >
                      <Text style={[styles.paymentOptionText, paymentMethod === method && styles.paymentOptionTextSelected]}>{method}</Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.label}>Observações</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Detalhes importantes para o atendimento"
                  style={[styles.input, styles.notesInput]}
                  placeholderTextColor={colors.muted}
                  multiline
                  textAlignVertical="top"
                />
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <Pressable onPress={submit} disabled={saving} style={[styles.submitButton, saving && styles.disabled]}>
                  {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Salvar no AsyncStorage</Text>}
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
  sheet: { maxHeight: '100%', backgroundColor: colors.background, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  heading: { color: colors.ink, fontSize: 23, fontWeight: '800', marginTop: 2 },
  closeButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  closeText: { color: colors.primary, fontSize: 30, lineHeight: 32 },
  form: { paddingBottom: 14 },
  formScroll: { flexShrink: 1 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 13, marginBottom: 7 },
  clientChoices: { gap: 8, paddingRight: 10 },
  clientChip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 18, paddingHorizontal: 13, paddingVertical: 9 },
  clientChipSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  clientChipText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  clientChipTextSelected: { color: '#FFFFFF' },
  paymentOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  paymentOption: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 18, paddingHorizontal: 11 },
  paymentOptionSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  paymentOptionText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  paymentOptionTextSelected: { color: '#FFFFFF' },
  input: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, color: colors.ink, fontSize: 16 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 5 },
  notesInput: { minHeight: 72 },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 10, padding: 10, marginTop: 12, fontSize: 14, lineHeight: 19 },
  submitButton: { minHeight: 50, backgroundColor: colors.primaryDark, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.65 },
});
