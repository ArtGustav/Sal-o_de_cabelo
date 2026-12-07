import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, Icon as Ionicons, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from './AdaptiveUI';
import { formatCurrencyInput, parseCurrencyInput, unformatCurrencyInput } from '../services/currency';
import colors from '../theme';

const paymentMethods = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'A definir'];

export default function ServiceCompletionModal({ visible, appointment, onClose, onSave }) {
  const [amount, setAmount] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [amountPaidEdited, setAmountPaidEdited] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    const details = appointment?.serviceDetails || {};
    const savedAmount = details.amount ?? appointment?.amount;
    const savedAmountPaid = details.amountPaid === undefined ? savedAmount : details.amountPaid;
    setAmount(formatCurrencyInput(savedAmount));
    setAmountPaid(formatCurrencyInput(savedAmountPaid));
    setAmountPaidEdited(details.amountPaid !== undefined);
    setDurationMinutes(details.durationMinutes == null ? '' : String(details.durationMinutes));
    setNotes(details.notes || '');
    setPaymentMethod(details.paymentMethod || appointment?.paymentMethod || 'A definir');
    setError('');
  }, [visible, appointment]);

  const submit = async () => {
    const parsedPrice = parseCurrencyInput(amount);
    const parsedAmountPaid = parseCurrencyInput(amountPaid);
    const parsedDuration = durationMinutes.trim() ? Number(durationMinutes.trim()) : null;
    if (!parsedPrice.valid) {
      setError('Informe um valor do serviço válido, como 120,00.');
      return;
    }
    if (!parsedAmountPaid.valid) {
      setError('Informe um valor pago válido, como 80,00.');
      return;
    }
    if (parsedDuration !== null && (!Number.isInteger(parsedDuration) || parsedDuration <= 0)) {
      setError('A duração deve ser informada em minutos inteiros.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await onSave({
        amount: parsedPrice.amount,
        amountPaid: parsedAmountPaid.amount,
        durationMinutes: parsedDuration,
        notes: notes.trim(),
        paymentMethod,
      });
      onClose();
      if (result?.notificationWarning) {
        Alert.alert('Atendimento salvo', result.notificationWarning);
      }
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível concluir o atendimento.');
    } finally {
      setSaving(false);
    }
  };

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
                <View style={styles.headingCopy}>
                  <Text style={styles.eyebrow}>FINALIZAR ATENDIMENTO</Text>
                  <Text style={styles.heading} numberOfLines={1}>{appointment?.clientName || 'Registrar serviço'}</Text>
                  <Text style={styles.subtitle} numberOfLines={1}>{appointment?.service || ''}</Text>
                </View>
                <Pressable onPress={onClose} disabled={saving} style={styles.closeButton} accessibilityLabel="Fechar conclusão">
                  <Ionicons name="close" size={22} color={colors.muted} />
                </Pressable>
              </View>
              <ScrollView style={styles.formScroll} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
                <Text style={styles.label}>Valor previsto do serviço (R$)</Text>
                <TextInput value={amount} onChangeText={changeAmount} onFocus={() => setAmount(unformatCurrencyInput(amount))} onBlur={blurAmount} style={styles.input} keyboardType="decimal-pad" placeholder="Ex.: 120,00" placeholderTextColor={colors.muted} accessibilityLabel="Valor previsto do serviço" />
                <Text style={styles.label}>Valor recebido (R$)</Text>
                <TextInput value={amountPaid} onChangeText={changeAmountPaid} onFocus={() => setAmountPaid(unformatCurrencyInput(amountPaid))} onBlur={() => setAmountPaid(formatCurrencyInput(amountPaid))} style={styles.input} keyboardType="decimal-pad" placeholder="Ex.: 80,00" placeholderTextColor={colors.muted} accessibilityLabel="Valor recebido pelo serviço" />
                <Text style={styles.hint}>O valor recebido é sugerido pelo valor do serviço. Ajuste para pagamento parcial ou limpe se não houve pagamento.</Text>
                <Text style={styles.label}>Duração (minutos)</Text>
                <TextInput value={durationMinutes} onChangeText={setDurationMinutes} style={styles.input} keyboardType="number-pad" placeholder="Ex.: 60" placeholderTextColor={colors.muted} accessibilityLabel="Duração do serviço em minutos" />
                <Text style={styles.label}>Forma de pagamento</Text>
                <View style={styles.options}>
                  {availablePaymentMethods.map((method) => (
                    <Pressable
                      key={method}
                      onPress={() => setPaymentMethod(method)}
                      style={[styles.option, paymentMethod === method && styles.optionSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: paymentMethod === method }}
                      accessibilityLabel={`Forma de pagamento: ${method}`}
                    >
                      <Text style={[styles.optionText, paymentMethod === method && styles.optionTextSelected]}>{method}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>Observações do serviço</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  style={[styles.input, styles.notesInput]}
                  multiline
                  textAlignVertical="top"
                  placeholder="Detalhes úteis sobre o atendimento"
                  placeholderTextColor={colors.muted}
                  accessibilityLabel="Observações do serviço"
                />
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <Pressable onPress={submit} disabled={saving} style={[styles.submitButton, saving && styles.disabled]}>
                  {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Salvar e concluir</Text>}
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
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  headingCopy: { flex: 1, paddingRight: 10 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  heading: { color: colors.ink, fontSize: 21, fontWeight: '800', marginTop: 3 },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 2 },
  closeButton: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  formScroll: { flexShrink: 1 },
  form: { paddingBottom: 14 },
  label: { color: colors.ink, fontSize: 14, fontWeight: '700', marginTop: 13, marginBottom: 7 },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 5 },
  input: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, color: colors.ink, fontSize: 16 },
  notesInput: { minHeight: 76 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 8, paddingHorizontal: 11 },
  optionSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  optionText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  optionTextSelected: { color: '#FFFFFF' },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 10, padding: 10, marginTop: 12, fontSize: 14, lineHeight: 19 },
  submitButton: { minHeight: 48, backgroundColor: colors.primaryDark, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.65 },
});
