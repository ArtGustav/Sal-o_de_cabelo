import React, { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { ActivityIndicator, Pressable, ScrollView, SafeAreaView, Switch, Text, TextInput, View } from '../components/AdaptiveUI';
import { useSalon } from '../services/SalonContext';
import { useAppearance } from '../services/AppearanceContext';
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
  const { preferences, updatePreferences, restoreDemoData } = useSalon();
  const { colors: palette } = useAppearance();
  const [salonName, setSalonName] = useState(preferences.salonName);
  const [endpoint, setEndpoint] = useState(preferences.aiEndpoint);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const aiConfigured = Boolean(preferences.aiEndpoint.trim());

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

  const saveEndpoint = () => {
    const value = endpoint.trim();
    if (value && !/^https?:\/\//i.test(value)) {
      setError('O endpoint deve começar com http:// ou https://.');
      return;
    }
    savePreference('aiEndpoint', value, setEndpoint);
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
              await restoreDemoData();
              setSalonName('Meu Salão');
              setEndpoint(process.env.EXPO_PUBLIC_AI_API_URL || '');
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
          <View style={styles.endpointHeading}>
            <Text style={styles.subsectionTitle}>IA Secretária</Text>
            <View style={[styles.status, aiConfigured ? styles.statusOn : styles.statusOff]}>
              <View style={[styles.statusDot, aiConfigured ? styles.dotOn : styles.dotOff]} />
              <Text style={[styles.statusText, aiConfigured ? styles.statusTextOn : styles.statusTextOff]}>
                {aiConfigured ? 'Configurada' : 'Sem endpoint'}
              </Text>
            </View>
          </View>
          <Text style={styles.label}>URL da API</Text>
          <TextInput
            value={endpoint}
            onChangeText={setEndpoint}
            placeholder="https://seu-servidor/assistant"
            placeholderTextColor={palette.muted}
            style={styles.endpointInput}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Endpoint da API da IA"
          />
          <Pressable onPress={saveEndpoint} disabled={Boolean(saving)} style={[styles.saveButton, styles.endpointButton]}>
            {saving === 'aiEndpoint' ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.saveButtonText}>Salvar endpoint</Text>}
          </Pressable>
          <Text style={styles.help}>A URL é salva neste aparelho. Não inclua chaves privadas no aplicativo.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dados Locais</Text>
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
  content: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 18 },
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
  settingRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 8 },
  settingCopy: { flex: 1, paddingRight: 8 },
  settingTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  settingDescription: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 3 },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, color: colors.ink, fontSize: 16 },
  saveButton: { backgroundColor: colors.primaryDark, borderRadius: 9, minWidth: 76, minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' },
  saveButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  endpointHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 10 },
  status: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingVertical: 5, paddingHorizontal: 8 },
  statusOn: { backgroundColor: '#E8F3EA' },
  statusOff: { backgroundColor: colors.soft },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  dotOn: { backgroundColor: colors.success },
  dotOff: { backgroundColor: colors.primary },
  statusText: { fontSize: 13, fontWeight: '700' },
  statusTextOn: { color: colors.success },
  statusTextOff: { color: colors.primaryDark },
  endpointInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, color: colors.ink, fontSize: 16 },
  endpointButton: { alignSelf: 'flex-start', marginTop: 8 },
  help: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 7 },
  restoreButton: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: '#D8B1B0', alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 10 },
  restoreText: { color: colors.primaryDark, fontWeight: '700', fontSize: 14 },
  error: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 9, padding: 10, marginBottom: 10, fontSize: 15 },
});
