import React, { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from './AdaptiveUI';
import colors from '../theme';

export default function ClientEditModal({ visible, client, onClose, onSave }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(client?.name || '');
    setPhone(client?.phone || '');
    setEmail(client?.email || '');
    setNotes(client?.notes || '');
    setError('');
  }, [visible, client]);

  const submit = async () => {
    if (!name.trim()) {
      setError('Informe o nome da cliente.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ name: name.trim(), phone: phone.trim(), email: email.trim(), notes: notes.trim() });
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar os dados da cliente.');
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
                <View>
                  <Text style={styles.eyebrow}>{client ? 'PERFIL' : 'CADASTRO'}</Text>
                  <Text style={styles.heading}>{client ? 'Editar cliente' : 'Novo cliente'}</Text>
                </View>
                <Pressable onPress={onClose} disabled={saving} style={styles.closeButton} accessibilityLabel="Fechar edição">
                  <Text style={styles.closeText}>×</Text>
                </Pressable>
              </View>
              <ScrollView style={styles.formScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
                <Text style={styles.label}>Nome *</Text>
                <TextInput value={name} onChangeText={setName} style={styles.input} accessibilityLabel="Nome da cliente" />
                <Text style={styles.label}>Telefone</Text>
                <TextInput value={phone} onChangeText={setPhone} style={styles.input} keyboardType="phone-pad" accessibilityLabel="Telefone da cliente" />
                <Text style={styles.label}>E-mail</Text>
                <TextInput value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" autoCapitalize="none" accessibilityLabel="E-mail da cliente" />
                <Text style={styles.label}>Observações</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Preferências, cuidados ou observações"
                  style={[styles.input, styles.notesInput]}
                  placeholderTextColor={colors.muted}
                  multiline
                  textAlignVertical="top"
                  accessibilityLabel="Observações da cliente"
                />
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <Pressable onPress={submit} disabled={saving} style={[styles.submitButton, saving && styles.disabled]}>
                  {saving
                    ? <ActivityIndicator color="#FFFFFF" />
                    : <Text style={styles.submitText}>{client ? 'Salvar alterações' : 'Cadastrar cliente'}</Text>}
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
  closeText: { color: colors.primaryDark, fontSize: 30, lineHeight: 32 },
  form: { paddingBottom: 14 },
  formScroll: { flexShrink: 1 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 13, marginBottom: 7 },
  input: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, color: colors.ink, fontSize: 16 },
  notesInput: { minHeight: 92 },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 10, padding: 10, marginTop: 12, fontSize: 14, lineHeight: 19 },
  submitButton: { minHeight: 50, backgroundColor: colors.primaryDark, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.65 },
});
