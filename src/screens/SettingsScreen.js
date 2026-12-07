import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { ActivityIndicator, Pressable, ScrollView, SafeAreaView, Switch, Text, TextInput, View } from '../components/AdaptiveUI';
import { useSalon } from '../services/SalonContext';
import { useAppearance } from '../services/AppearanceContext';
import { deleteGroqApiKey, getGroqApiKey, saveGroqApiKey } from '../services/groqKeyStore';
import { getReminderPermission } from '../services/appointmentNotifications';
import { DEFAULT_GROQ_MODEL, GROQ_MODELS } from '../data/groqModels';
import colors from '../theme';

function ChoiceRow({ label, value, options, onChange, disabled }) {
  return (
    <View style={styles.choiceBlock}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choiceRow}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={option.id || option.label}
              style={[styles.choice, selected && styles.choiceSelected]}
            >
              <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ToggleRow({ title, description, value, onValueChange, colors: palette, disabled }) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingCopy}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingDescription}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: palette.border, true: palette.primary }}
        thumbColor={palette.surface}
        accessibilityLabel={title}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const {
    preferences,
    updatePreferences,
    restoreDemoData,
    clearAppointmentsAndServices,
    enableAppointmentReminders,
  } = useSalon();
  const { colors: palette } = useAppearance();
  const [salonName, setSalonName] = useState(preferences.salonName);
  const [groqKey, setGroqKey] = useState('');
  const [groqConfigured, setGroqConfigured] = useState(false);
  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [notificationsSupported, setNotificationsSupported] = useState(true);
  const [loadingSecureSettings, setLoadingSecureSettings] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const aiConfigured = groqConfigured;

  useEffect(() => {
    let active = true;
    Promise.allSettled([getGroqApiKey(), getReminderPermission()])
      .then(([keyResult, permissionResult]) => {
        if (!active) return;
        if (keyResult.status === 'fulfilled') {
          setGroqConfigured(Boolean(keyResult.value));
        } else {
          setError(keyResult.reason?.message || 'Não foi possível carregar a chave Groq segura.');
        }
        if (permissionResult.status === 'fulfilled') {
          setNotificationsGranted(Boolean(permissionResult.value.granted));
          setNotificationsSupported(!permissionResult.value.unsupported);
        } else {
          setError(permissionResult.reason?.message || 'Não foi possível consultar a permissão de notificações.');
        }
      })
      .finally(() => {
        if (active) setLoadingSecureSettings(false);
      });
    return () => { active = false; };
  }, []);

  const savePreference = async (key, value, setLocalValue) => {
    setSaving(key);
    setError('');
    try {
      await updatePreferences({ [key]: value });
      setLocalValue?.(value);
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar a preferência.');
    } finally {
      setSaving('');
    }
  };

  const saveSalonName = () => {
    const value = salonName.trim();
    if (!value) {
      setError('Informe um nome para o salão.');
      return;
    }
    savePreference('salonName', value, setSalonName);
  };

  const saveGroqKey = async () => {
    if (!groqKey.trim()) {
      setError('Informe a GROQ_API_KEY antes de salvar.');
      return;
    }
    setSaving('groq-key');
    setError('');
    try {
      await saveGroqApiKey(groqKey);
      setGroqConfigured(true);
      setGroqKey('');
      Alert.alert('Chave salva', 'A chave Groq foi armazenada com segurança neste aparelho.');
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar a chave Groq.');
    } finally {
      setSaving('');
    }
  };

  const removeGroqKey = () => {
    Alert.alert('Remover chave Groq?', 'A IA deixará de usar Groq até uma nova chave ser configurada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          setSaving('groq-key');
          setError('');
          try {
            await deleteGroqApiKey();
            setGroqConfigured(false);
          } catch (removeError) {
            setError(removeError.message || 'Não foi possível remover a chave Groq.');
          } finally {
            setSaving('');
          }
        },
      },
    ]);
  };

  const enableReminders = async () => {
    setSaving('notifications');
    setError('');
    try {
      const result = await enableAppointmentReminders();
      const permission = await getReminderPermission();
      setNotificationsGranted(Boolean(permission.granted));
      setNotificationsSupported(!permission.unsupported);
      if (result?.notificationWarning) {
        setError(result.notificationWarning);
      } else {
        const count = result?.scheduledCount || 0;
        Alert.alert(
          'Lembretes ativados',
          count ? `${count} agendamento(s) futuro(s) receberam lembretes locais.` : 'A permissão está ativa. Novos agendamentos receberão lembretes.',
        );
      }
    } catch (permissionError) {
      setError(permissionError.message || 'Não foi possível ativar os lembretes.');
    } finally {
      setSaving('');
    }
  };

  const confirmRestore = () => {
    Alert.alert(
      'Restaurar dados de demonstração?',
      'Clientes, agenda, serviços e preferências voltarão aos valores iniciais.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: async () => {
            setSaving('restore');
            setError('');
            try {
              const result = await restoreDemoData();
              setSalonName('Meu Salão');
              if (result?.notificationWarning) setError(result.notificationWarning);
            } catch (restoreError) {
              setError(restoreError.message || 'Não foi possível restaurar os dados.');
            } finally {
              setSaving('');
            }
          },
        },
      ],
    );
  };

  const confirmClearRecords = () => {
    Alert.alert(
      'Zerar agendamentos e serviços?',
      'Todos os agendamentos e registros de serviços serão removidos. Clientes, fotos, preferências e a chave Groq serão mantidos; os vínculos de serviço das fotos serão limpos.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Zerar registros',
          style: 'destructive',
          onPress: async () => {
            setSaving('clear-records');
            setError('');
            try {
              const result = await clearAppointmentsAndServices();
              if (result?.notificationWarning) setError(result.notificationWarning);
              else Alert.alert('Registros removidos', 'Agendamentos e serviços foram zerados.');
            } catch (clearError) {
              setError(clearError.message || 'Não foi possível zerar os agendamentos e serviços.');
            } finally {
              setSaving('');
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>PREFERÊNCIAS DO ESPAÇO</Text>
        <Text style={styles.heading}>Configurações</Text>
        <Text style={styles.subtitle}>Ajuste leitura, aparência e recursos do salão.</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Acessibilidade e Fonte</Text>
          <ChoiceRow
            label="Tamanho da fonte"
            value={preferences.fontSize}
            options={[
              { value: 'standard', label: 'Padrão' },
              { value: 'large', label: 'Grande' },
              { value: 'extraLarge', label: 'Extra grande' },
            ]}
            onChange={(value) => savePreference('fontSize', value)}
            disabled={Boolean(saving)}
          />
          <ToggleRow
            title="Alto contraste"
            description="Reforça o contraste entre textos, fundos e controles."
            value={preferences.highContrast}
            onValueChange={(value) => savePreference('highContrast', value)}
            colors={palette}
            disabled={Boolean(saving)}
          />
          <ToggleRow
            title="Alvos de toque maiores"
            description="Amplia os principais botões e áreas interativas."
            value={preferences.largeTargets}
            onValueChange={(value) => savePreference('largeTargets', value)}
            colors={palette}
            disabled={Boolean(saving)}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Aparência e Temas</Text>
          <ChoiceRow
            label="Tema visual"
            value={preferences.theme}
            options={[
              { value: 'light', label: 'Claro' },
              { value: 'soft', label: 'Suave' },
              { value: 'dark', label: 'Escuro' },
            ]}
            onChange={(value) => savePreference('theme', value)}
            disabled={Boolean(saving)}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Salão & IA Secretária</Text>
          <Text style={styles.label}>Nome exibido na agenda</Text>
          <View style={styles.inputRow}>
            <TextInput value={salonName} onChangeText={setSalonName} style={styles.input} maxLength={60} accessibilityLabel="Nome do salão" />
            <Pressable onPress={saveSalonName} disabled={Boolean(saving)} style={styles.saveButton}>
              {saving === 'salonName' ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.saveButtonText}>Salvar</Text>}
            </Pressable>
          </View>
          <ToggleRow
            title="Exibir telefones das clientes"
            description="Controla a exibição nas listas e perfis."
            value={preferences.showClientPhone}
            onValueChange={(value) => savePreference('showClientPhone', value)}
            colors={palette}
            disabled={Boolean(saving)}
          />
          <View style={styles.subsectionHeading}>
            <Text style={styles.subsectionTitle}>IA Secretária</Text>
            <View style={[styles.status, aiConfigured ? styles.statusOn : styles.statusOff]}>
              <View style={[styles.statusDot, aiConfigured ? styles.dotOn : styles.dotOff]} />
              <Text style={[styles.statusText, aiConfigured ? styles.statusTextOn : styles.statusTextOff]}>
                {loadingSecureSettings ? 'Verificando' : groqConfigured ? 'Groq configurada' : 'Não configurada'}
              </Text>
            </View>
          </View>
          <Text style={styles.label}>Chave GROQ_API_KEY</Text>
          <TextInput
            value={groqKey}
            onChangeText={setGroqKey}
            placeholder={groqConfigured ? 'Chave salva com segurança' : 'Cole sua chave Groq'}
            placeholderTextColor={palette.muted}
            style={styles.apiKeyInput}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            accessibilityLabel="Chave de API Groq"
          />
          <View style={styles.groqActions}>
            <Pressable onPress={saveGroqKey} disabled={Boolean(saving) || loadingSecureSettings} style={[styles.saveButton, styles.groqSaveButton]}>
              {saving === 'groq-key' ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.saveButtonText}>Salvar chave</Text>}
            </Pressable>
            {groqConfigured && (
              <Pressable onPress={removeGroqKey} disabled={Boolean(saving)} style={styles.removeKeyButton}>
                <Text style={styles.removeKeyText}>Remover</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.help}>A chave fica no armazenamento seguro do aparelho, não no AsyncStorage nem no código. Ao conversar, a mensagem e dados necessários da agenda/serviços são enviados à Groq. Não envie informações sensíveis; para distribuir o app, prefira um backend intermediário.</Text>
          <ChoiceRow
            label="Modelo da Groq"
            value={preferences.aiModel || DEFAULT_GROQ_MODEL}
            options={GROQ_MODELS.map((model) => ({ value: model.id, id: model.id, label: model.label }))}
            onChange={(value) => savePreference('aiModel', value)}
            disabled={Boolean(saving)}
          />
          {saving === 'aiModel' ? (
            <View style={styles.modelSaving}>
              <ActivityIndicator color={palette.primary} size="small" />
              <Text style={styles.help}>Salvando modelo...</Text>
            </View>
          ) : (
            <Text style={styles.help}>Identificador usado na API: {preferences.aiModel || DEFAULT_GROQ_MODEL}. A escolha é salva nas preferências do salão.</Text>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.subsectionHeading}>
            <Text style={styles.sectionTitle}>Notificações de Agendamentos</Text>
            <View style={[styles.status, notificationsGranted ? styles.statusOn : styles.statusOff]}>
              <View style={[styles.statusDot, notificationsGranted ? styles.dotOn : styles.dotOff]} />
              <Text style={[styles.statusText, notificationsGranted ? styles.statusTextOn : styles.statusTextOff]}>
                {loadingSecureSettings ? 'Verificando' : !notificationsSupported ? 'Indisponíveis' : notificationsGranted ? 'Ativadas' : 'Desativadas'}
              </Text>
            </View>
          </View>
          <Text style={styles.settingDescription}>Lembretes locais no aparelho do salão, 24 horas, 2 horas e 15 minutos antes. A permissão só é solicitada quando você ativa este recurso. Toque para abrir o horário, ligar à cliente e registrar a confirmação.</Text>
          <Pressable
            onPress={enableReminders}
            disabled={Boolean(saving) || loadingSecureSettings || !notificationsSupported}
            style={[styles.saveButton, styles.notificationButton, (Boolean(saving) || !notificationsSupported) && styles.disabled]}
          >
            {saving === 'notifications'
              ? <ActivityIndicator color="#FFFFFF" size="small" />
              : <Text style={styles.saveButtonText}>{notificationsGranted ? 'Ativar lembretes futuros' : 'Permitir e ativar lembretes'}</Text>}
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dados Locais</Text>
          <Text style={styles.settingDescription}>Zera agendamentos e serviços, mas mantém clientes, fotos e preferências.</Text>
          <Pressable onPress={confirmClearRecords} disabled={Boolean(saving)} style={styles.clearRecordsButton}>
            {saving === 'clear-records'
              ? <ActivityIndicator color={palette.danger} />
              : <Text style={styles.clearRecordsText}>Zerar agendamentos e serviços</Text>}
          </Pressable>
          <Text style={styles.settingDescription}>Restaura clientes, fotos e agendamentos de exemplo.</Text>
          <Pressable onPress={confirmRestore} disabled={Boolean(saving)} style={styles.restoreButton}>
            {saving === 'restore' ? <ActivityIndicator color={palette.primary} /> : <Text style={styles.restoreText}>Restaurar dados de demonstração</Text>}
          </Pressable>
        </View>

        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 112 },
  eyebrow: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 1, marginBottom: 3 },
  heading: { color: colors.ink, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 15, marginTop: 3, marginBottom: 12 },
  section: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, marginBottom: 8 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  subsectionTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  label: { color: colors.muted, fontSize: 14, marginTop: 10, marginBottom: 6 },
  choiceBlock: { marginTop: 2 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: { flexGrow: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  choiceSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  choiceText: { color: colors.ink, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  choiceTextSelected: { color: '#FFFFFF' },
  modelSaving: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  settingRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 8 },
  settingCopy: { flex: 1, paddingRight: 8 },
  settingTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  settingDescription: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 3 },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, color: colors.ink, fontSize: 16 },
  saveButton: { backgroundColor: colors.primaryDark, borderRadius: 9, minWidth: 76, minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' },
  saveButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  subsectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 10 },
  status: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingVertical: 5, paddingHorizontal: 8 },
  statusOn: { backgroundColor: '#E8F3EA' },
  statusOff: { backgroundColor: colors.soft },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  dotOn: { backgroundColor: colors.success },
  dotOff: { backgroundColor: colors.primary },
  statusText: { fontSize: 13, fontWeight: '700' },
  statusTextOn: { color: colors.success },
  statusTextOff: { color: colors.primary },
  apiKeyInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, color: colors.ink, fontSize: 16 },
  groqActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  groqSaveButton: { minWidth: 120 },
  removeKeyButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  removeKeyText: { color: colors.danger, fontSize: 14, fontWeight: '700' },
  notificationButton: { alignSelf: 'flex-start', marginTop: 11 },
  disabled: { opacity: 0.6 },
  help: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 7 },
  clearRecordsButton: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: colors.danger, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 10 },
  clearRecordsText: { color: colors.danger, fontWeight: '700', fontSize: 14 },
  restoreButton: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: '#D8B1B0', alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 10 },
  restoreText: { color: colors.primaryDark, fontWeight: '700', fontSize: 14 },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 9, padding: 10, marginBottom: 10, fontSize: 15 },
});
