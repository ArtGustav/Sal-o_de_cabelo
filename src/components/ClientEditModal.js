import React, { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, Icon as Ionicons, Image, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from './AdaptiveUI';
import { pickClientAvatar } from '../services/photoPicker';
import colors, { designTokens } from '../theme';

function displayBirthday(value) {
  if (!value) return '';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(value);
}

function parseBirthday(value) {
  if (!value.trim()) return '';
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  if (parsed.getFullYear() !== Number(year)
    || parsed.getMonth() !== Number(month) - 1
    || parsed.getDate() !== Number(day)) return null;
  return `${year}-${month}-${day}`;
}

function formatBirthdayInput(value) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export default function ClientEditModal({ visible, client, onClose, onSave }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [birthday, setBirthday] = useState('');
  const [avatar, setAvatar] = useState('');
  const [avatarSource, setAvatarSource] = useState(null);
  const [avatarError, setAvatarError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(client?.name || '');
    setPhone(client?.phone || '');
    setEmail(client?.email || '');
    setNotes(client?.notes || '');
    setBirthday(displayBirthday(client?.birthday));
    setAvatar(client?.avatar || '');
    setAvatarSource(null);
    setAvatarError('');
    setError('');
  }, [visible, client]);

  const selectAvatar = async (source) => {
    setAvatarSource(source);
    setAvatarError('');
    try {
      const selectedAvatar = await pickClientAvatar(source);
      if (selectedAvatar) setAvatar(selectedAvatar);
    } catch (pickError) {
      setAvatarError(pickError.message || 'Não foi possível atualizar a foto de perfil.');
    } finally {
      setAvatarSource(null);
    }
  };

  const submit = async () => {
    if (!name.trim()) {
      setError('Informe o nome da cliente.');
      return;
    }
    const parsedBirthday = parseBirthday(birthday);
    if (parsedBirthday === null) {
      setError('Informe uma data de aniversário válida no formato DD/MM/AAAA.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        notes: notes.trim(),
        birthday: parsedBirthday,
        avatar,
      });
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
                <View style={styles.avatarSection}>
                  {avatar
                    ? <Image source={{ uri: avatar }} style={styles.avatar} />
                    : <View style={[styles.avatar, styles.avatarFallback]}><Ionicons name="person-outline" size={27} color={colors.primary} /></View>}
                  <View style={styles.avatarControls}>
                    <Text style={styles.avatarTitle}>Foto de perfil</Text>
                    <View style={styles.avatarButtons}>
                      <Pressable onPress={() => selectAvatar('camera')} disabled={Boolean(avatarSource)} style={styles.avatarButton} accessibilityRole="button">
                        {avatarSource === 'camera' ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="camera-outline" size={17} color={colors.primary} />}
                        <Text style={styles.avatarButtonText}>Câmera</Text>
                      </Pressable>
                      <Pressable onPress={() => selectAvatar('gallery')} disabled={Boolean(avatarSource)} style={styles.avatarButton} accessibilityRole="button">
                        {avatarSource === 'gallery' ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="images-outline" size={17} color={colors.primary} />}
                        <Text style={styles.avatarButtonText}>Galeria</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
                {!!avatarError && <Text accessibilityRole="alert" style={styles.photoError}>{avatarError}</Text>}
                <Text style={styles.label}>Nome *</Text>
                <TextInput value={name} onChangeText={setName} style={styles.input} accessibilityLabel="Nome da cliente" />
                <Text style={styles.label}>Telefone</Text>
                <TextInput value={phone} onChangeText={setPhone} style={styles.input} keyboardType="phone-pad" accessibilityLabel="Telefone da cliente" />
                <Text style={styles.label}>Aniversário</Text>
                <TextInput value={birthday} onChangeText={(value) => setBirthday(formatBirthdayInput(value))} style={styles.input} keyboardType="number-pad" placeholder="DD/MM/AAAA" placeholderTextColor={colors.muted} maxLength={10} accessibilityLabel="Data de aniversário da cliente" />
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
                <Pressable onPress={submit} disabled={saving || Boolean(avatarSource)} style={[styles.submitButton, (saving || avatarSource) && styles.disabled]}>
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
  sheet: { maxHeight: '100%', backgroundColor: colors.background, borderTopLeftRadius: designTokens.radii.panel, borderTopRightRadius: designTokens.radii.panel, paddingHorizontal: designTokens.spacing.lg, paddingTop: designTokens.spacing.lg, paddingBottom: 10, ...designTokens.elevation.card },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: designTokens.spacing.sm },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  heading: { color: colors.ink, fontSize: 23, fontWeight: '800', marginTop: 2 },
  closeButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  closeText: { color: colors.primary, fontSize: 30, lineHeight: 32 },
  avatarSection: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 12 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.soft },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarControls: { flex: 1 },
  avatarTitle: { color: colors.ink, fontSize: 14, fontWeight: '700', marginBottom: 7 },
  avatarButtons: { flexDirection: 'row', gap: 7 },
  avatarButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 40, borderRadius: designTokens.radii.control, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, backgroundColor: colors.surface },
  avatarButtonText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  photoError: { color: colors.danger, fontSize: 13, lineHeight: 18, marginBottom: 5 },
  form: { paddingBottom: 14 },
  formScroll: { flexShrink: 1 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: designTokens.spacing.md, marginBottom: 7 },
  input: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: designTokens.radii.control, paddingHorizontal: designTokens.spacing.md, paddingVertical: 12, color: colors.ink, fontSize: 16 },
  notesInput: { minHeight: 92 },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 10, padding: 10, marginTop: 12, fontSize: 14, lineHeight: 19 },
  submitButton: { minHeight: 50, backgroundColor: colors.primaryDark, borderRadius: designTokens.radii.control, alignItems: 'center', justifyContent: 'center', marginTop: designTokens.spacing.lg },
  submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.65 },
});
