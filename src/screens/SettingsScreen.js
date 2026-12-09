import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View as NativeView } from 'react-native';
import { ActivityIndicator, Icon as Ionicons, Pressable, ScrollView, SafeAreaView, Switch, Text, TextInput, View } from '../components/AdaptiveUI';
import { useSalon } from '../services/SalonContext';
import { useAppearance } from '../services/AppearanceContext';
import { deleteGroqApiKey, getGroqApiKey, saveGroqApiKey } from '../services/groqKeyStore';
import { getReminderPermission } from '../services/appointmentNotifications';
import { DEFAULT_GROQ_MODEL, GROQ_MODELS } from '../data/groqModels';
import colors, { designTokens } from '../theme';

const themeOptions = [
  { value: 'system', label: 'Automático', description: 'Segue a aparência do aparelho.', swatches: ['#FFFEFA', '#171716'] },
  { value: 'light', label: 'Claro', description: 'Marfim e dourado clássico.', swatches: ['#F8F5EE', '#C99E47'] },
  { value: 'soft', label: 'Suave', description: 'Tons quentes e aconchegantes.', swatches: ['#F0E7D5', '#D0A84D'] },
  { value: 'rose', label: 'Rosé', description: 'Rosa queimado com detalhes elegantes.', swatches: ['#F8EEF0', '#9B5368'] },
  { value: 'lavender', label: 'Lavanda', description: 'Lilás suave e violeta profundo.', swatches: ['#F1EFF8', '#655A9A'] },
  { value: 'mint', label: 'Menta', description: 'Verde natural e fresco.', swatches: ['#EDF5F0', '#397456'] },
  { value: 'ocean', label: 'Oceano', description: 'Azul-petróleo e tons aquáticos.', swatches: ['#EDF5F7', '#246D7A'] },
  { value: 'sand', label: 'Areia', description: 'Neutros terrosos e madeira.', swatches: ['#F5F0E7', '#80643C'] },
  { value: 'dark', label: 'Escuro', description: 'Preto e dourado tradicional.', swatches: ['#080808', '#D9B34F'] },
  { value: 'graphite', label: 'Grafite', description: 'Carvão moderno com prata e ouro.', swatches: ['#11151A', '#8998AA'] },
  { value: 'gold', label: 'Preto e ouro', description: 'Preto intenso e ouro luminoso.', swatches: ['#000000', '#FFDE8A'] },
];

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
              {Array.isArray(option.swatches) && (
                <View style={styles.themeSwatches} accessibilityElementsHidden>
                  {option.swatches.map((color) => (
                    <View key={color} style={[styles.themeSwatch, { backgroundColor: color }]} />
                  ))}
                </View>
              )}
              <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ThemeChoiceList({ value, onChange, disabled }) {
  const { colors: palette } = useAppearance();
  return (
    <View style={styles.themeOptions}>
      {themeOptions.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            accessibilityLabel={`${option.label}. ${option.description}`}
            style={[
              styles.themeOption,
              selected && { backgroundColor: palette.soft, borderColor: palette.primary },
              disabled && styles.disabled,
            ]}
          >
            <View style={styles.themeOptionCopy}>
              <Text style={styles.themeOptionTitle}>{option.label}</Text>
              <Text style={styles.themeOptionDescription}>{option.description}</Text>
            </View>
            <View style={styles.themeOptionSwatches} accessibilityElementsHidden>
              {option.swatches.map((swatch) => (
                <NativeView key={swatch} style={[styles.themeSwatch, { backgroundColor: swatch, borderColor: palette.border }]} />
              ))}
            </View>
            <Ionicons
              name={selected ? 'checkmark-circle' : 'ellipse-outline'}
              size={22}
              color={selected ? palette.primary : palette.muted}
            />
          </Pressable>
        );
      })}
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

function SectionHeading({ icon, title, description, trailing }) {
  const { colors: palette } = useAppearance();
  return (
    <View style={styles.sectionHeading}>
      <View style={[styles.sectionIcon, { backgroundColor: palette.soft }]}>
        <Ionicons name={icon} size={19} color={palette.primary} />
      </View>
      <View style={styles.sectionHeadingCopy}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {!!description && <Text style={styles.sectionDescription}>{description}</Text>}
      </View>
      {trailing}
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
        <View style={styles.pageHeader}>
          <View style={[styles.pageHeaderIcon, { backgroundColor: palette.primaryDark }]}>
            <Ionicons name="settings-outline" size={23} color={palette.onPrimary} />
          </View>
          <View style={styles.pageHeaderCopy}>
            <Text style={styles.eyebrow}>PREFERÊNCIAS DO ESPAÇO</Text>
            <Text style={styles.heading}>Configurações</Text>
            <Text style={styles.subtitle}>Ajuste leitura, aparência e recursos do salão.</Text>
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading
            icon="accessibility-outline"
            title="Acessibilidade"
            description="Leitura, contraste e conforto de uso."
          />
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
          <SectionHeading
            icon="color-palette-outline"
            title="Aparência"
            description="Cores inspiradas no preto e dourado da marca."
          />
          <Text style={styles.label}>Tema visual</Text>
          <ThemeChoiceList
            value={preferences.theme}
            onChange={(value) => savePreference('theme', value)}
            disabled={Boolean(saving)}
          />
          <Text style={styles.help}>“Automático” acompanha o modo claro ou escuro definido no aparelho.</Text>
        </View>

        <View style={styles.section}>
          <SectionHeading
            icon="sparkles-outline"
            title="Salão e IA"
            description="Identidade, privacidade e conexão com a Groq."
          />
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
          <SectionHeading
            icon="notifications-outline"
            title="Notificações"
            description="Avisos 24h, 2h e 15min antes."
            trailing={(
              <View style={[styles.status, notificationsGranted ? styles.statusOn : styles.statusOff]}>
              <View style={[styles.statusDot, notificationsGranted ? styles.dotOn : styles.dotOff]} />
              <Text style={[styles.statusText, notificationsGranted ? styles.statusTextOn : styles.statusTextOff]}>
                {loadingSecureSettings ? 'Verificando' : !notificationsSupported ? 'Indisponíveis' : notificationsGranted ? 'Ativadas' : 'Desativadas'}
              </Text>
            </View>
            )}
          />
          <Text style={styles.settingDescription}>Ao tocar no lembrete, você pode abrir o agendamento, ligar à cliente ou registrar a confirmação. A permissão só é solicitada ao ativar este recurso.</Text>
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
          <SectionHeading
            icon="server-outline"
            title="Dados locais"
            description="Gerencie registros e dados de demonstração."
          />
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
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 124 },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  pageHeaderIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pageHeaderCopy: { flex: 1 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 2 },
  heading: { color: colors.ink, fontSize: 25, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 2 },
  section: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 14, marginBottom: 12, ...designTokens.elevation.card },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 9 },
  sectionIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sectionHeadingCopy: { flex: 1, minWidth: 0 },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  sectionDescription: { color: colors.muted, fontSize: 12, lineHeight: 16, marginTop: 2 },
  subsectionTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  label: { color: colors.muted, fontSize: 14, marginTop: 10, marginBottom: 6 },
  choiceBlock: { marginTop: 2 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: { flexGrow: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  themeSwatches: { flexDirection: 'row', gap: 5, marginBottom: 4 },
  themeSwatch: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: '#B9A778' },
  choiceSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  choiceText: { color: colors.ink, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  choiceTextSelected: { color: '#FFFFFF' },
  themeOptions: { gap: 7 },
  themeOption: { minHeight: 60, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: colors.background },
  themeOptionCopy: { flex: 1, minWidth: 0, paddingRight: 8 },
  themeOptionTitle: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  themeOptionDescription: { color: colors.muted, fontSize: 12, lineHeight: 16, marginTop: 2 },
  themeOptionSwatches: { flexDirection: 'row', gap: 4, marginRight: 9 },
  themeSwatch: { width: 15, height: 15, borderRadius: 8, borderWidth: 1 },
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
