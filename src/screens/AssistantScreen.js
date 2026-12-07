import React, { useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, FlatList, Icon as Ionicons, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '../components/AdaptiveUI';
import AssistantTable from '../components/AssistantTable';
import EmptyState from '../components/EmptyState';
import { sendAssistantMessage } from '../services/aiAssistant';
import { useSalon } from '../services/SalonContext';
import colors from '../theme';

const quickCommands = [
  { label: 'Criar', icon: 'add-outline', prompt: 'Quero criar um agendamento: ' },
  { label: 'Consultar', icon: 'search-outline', prompt: 'Quais são os próximos agendamentos?' },
  { label: 'Editar', icon: 'create-outline', prompt: 'Quero editar um agendamento: ' },
  { label: 'Cancelar', icon: 'close-circle-outline', prompt: 'Quero cancelar um agendamento: ' },
  { label: 'Pagamentos', icon: 'cash-outline', prompt: 'Mostre os pagamentos recentes em uma tabela com cliente, serviço, valor e forma de pagamento.' },
  { label: 'Horários', icon: 'time-outline', prompt: 'Resuma em uma tabela os próximos agendamentos por dia e horário.' },
];

function applyAction(action, salon, methods) {
  if (!action || typeof action !== 'object') return null;

  if (action.type === 'CREATE_APPOINTMENT') {
    const client = salon.clients.find((item) =>
      (action.clientId && item.id === action.clientId)
      || (typeof action.clientName === 'string' && item.name.toLocaleLowerCase('pt-BR') === action.clientName.toLocaleLowerCase('pt-BR')),
    );
    const date = new Date(action.date);
    if (!client || typeof action.service !== 'string' || !action.service.trim() || Number.isNaN(date.getTime())) {
      throw new Error('A IA retornou dados incompletos para criar o agendamento.');
    }
    return methods.addAppointment({
      id: `appointment-${Date.now()}`,
      clientId: client.id,
      clientName: client.name,
      service: action.service.trim(),
      date: date.toISOString(),
      status: 'scheduled',
      notes: typeof action.notes === 'string' ? action.notes : '',
    }).then((result) => result?.notificationWarning
      ? `Agendamento criado. ${result.notificationWarning}`
      : 'Agendamento criado e salvo no aparelho.');
  }

  if (action.type === 'UPDATE_APPOINTMENT') {
    const id = action.appointmentId;
    if (typeof id !== 'string' || !salon.appointments.some((item) => item.id === id)) {
      throw new Error('Não encontrei o agendamento que a IA tentou atualizar.');
    }
    const changes = {};
    if (typeof action.service === 'string' && action.service.trim()) changes.service = action.service.trim();
    if (typeof action.date === 'string' && !Number.isNaN(new Date(action.date).getTime())) changes.date = new Date(action.date).toISOString();
    if (action.status === 'scheduled' || action.status === 'completed') changes.status = action.status;
    if (!Object.keys(changes).length) throw new Error('A IA não informou alterações válidas para o agendamento.');
    return methods.updateAppointment(id, changes).then((result) => result?.notificationWarning
      ? `Agendamento atualizado. ${result.notificationWarning}`
      : 'Agendamento atualizado e salvo no aparelho.');
  }

  if (action.type === 'DELETE_APPOINTMENT') {
    const id = action.appointmentId;
    if (typeof id !== 'string' || !salon.appointments.some((item) => item.id === id)) {
      throw new Error('Não encontrei o agendamento que a IA tentou excluir.');
    }
    return methods.deleteAppointment(id).then((result) => result?.notificationWarning
      ? `Agendamento excluído. ${result.notificationWarning}`
      : 'Agendamento excluído do aparelho.');
  }

  throw new Error('A IA retornou uma ação que ainda não é suportada.');
}

export default function AssistantScreen() {
  const salon = useSalon();
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    const message = input.trim();
    if (!message || loading) return;
    setInput('');
    setError('');
    setLoading(true);
    setMessages((current) => [...current, { id: `user-${Date.now()}`, text: message, role: 'user' }]);

    try {
      const result = await sendAssistantMessage(message, {
        salonName: salon.preferences.salonName,
        currentDate: new Date().toLocaleString('pt-BR'),
        clients: salon.clients.map(({ id, name }) => ({ id, name })),
        appointments: salon.appointments.slice(-100).map(({
          id, clientId, clientName, service, date, status, clientConfirmed, serviceId, serviceDetails,
        }) => ({
          id, clientId, clientName, service, date, status, serviceId,
          serviceDetails: serviceDetails || null,
          clientConfirmed: Boolean(clientConfirmed),
        })),
        services: salon.services.slice(-100).map(({
          id, appointmentId, clientId, clientName, name, status, completedAt,
          amount, amountPaid, paymentMethod, durationMinutes, notes,
        }) => ({
          id, appointmentId: appointmentId || null, clientId, clientName, name, status,
          completedAt, amount, amountPaid, paymentMethod, durationMinutes, notes,
        })),
      }, {
        model: salon.preferences.aiModel,
        history: messages.slice(-10).map(({ role, text }) => ({ role, content: text })),
      });
      let actionNote = '';
      if (result.action) {
        actionNote = await applyAction(result.action, salon, {
          addAppointment: salon.addAppointment,
          updateAppointment: salon.updateAppointment,
          deleteAppointment: salon.deleteAppointment,
        });
      }
      setMessages((current) => [...current, {
        id: `assistant-${Date.now()}`,
        text: result.reply,
        role: 'assistant',
        actionSummary: actionNote,
        table: result.table,
      }]);
    } catch (requestError) {
      setError(requestError.message || 'Não foi possível enviar a mensagem.');
    } finally {
      setLoading(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <FlatList
          ref={listRef}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          data={messages}
          keyExtractor={(item) => item.id}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={(
            <View style={styles.header}>
              <View style={styles.intro}>
                <View style={styles.icon}><Ionicons name="sparkles" size={17} color={colors.primary} /></View>
                <View style={styles.introText}>
                  <Text style={styles.heading}>IA Secretária</Text>
                  <Text style={styles.subtitle}>Agenda, serviços e perguntas de acompanhamento</Text>
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickCommands}>
                {quickCommands.map((command) => (
                  <Pressable
                    key={command.label}
                    onPress={() => {
                      setInput(command.prompt);
                      inputRef.current?.focus();
                    }}
                    style={styles.quickCommand}
                    accessibilityRole="button"
                    accessibilityLabel={`${command.label} agendamento`}
                  >
                    <Ionicons name={command.icon} size={13} color={colors.primary} />
                    <Text style={styles.quickCommandText}>{command.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
          ListEmptyComponent={<EmptyState compact title="Como posso ajudar?" message={'Ex.: “Agendar Maria amanhã às 14h para escova”. Configure a GROQ_API_KEY ou um endpoint em Configurações.'} />}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
              <Text style={[styles.message, item.role === 'user' && styles.userMessage]}>{item.text}</Text>
              {item.role === 'assistant' && <AssistantTable table={item.table} />}
              {!!item.actionSummary && (
                <View style={styles.actionSummary}>
                  <Ionicons name="checkmark-circle" size={17} color={colors.success} />
                  <View style={styles.actionCopy}>
                    <Text style={styles.actionTitle}>Ação salva na agenda</Text>
                    <Text style={styles.actionText}>{item.actionSummary}</Text>
                  </View>
                </View>
              )}
            </View>
          )}
          ListFooterComponent={loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={colors.primary} />
              <View style={styles.loadingCopy}>
                <Text style={styles.loadingTitle}>Analisando solicitação</Text>
                <Text style={styles.loadingText}>A IA está organizando sua agenda...</Text>
              </View>
            </View>
          ) : null}
        />
        {!!error && (
          <View accessibilityRole="alert" style={styles.errorPanel}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <View style={styles.errorCopy}>
              <Text style={styles.errorTitle}>Não foi possível concluir</Text>
              <Text style={styles.error}>{error}</Text>
            </View>
          </View>
        )}
        <View style={styles.composer}>
          <TextInput
            ref={inputRef}
            value={input}
            onChangeText={setInput}
            placeholder="Escreva sua solicitação..."
            placeholderTextColor={colors.muted}
            style={styles.input}
            multiline
            maxLength={1000}
            accessibilityLabel="Mensagem para a IA Secretária"
          />
          <Pressable onPress={send} disabled={!input.trim() || loading} style={[styles.sendButton, (!input.trim() || loading) && styles.sendDisabled]} accessibilityLabel="Enviar mensagem">
            {loading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Ionicons name="arrow-up" size={21} color="#FFFFFF" />}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  listContent: { flexGrow: 1, paddingHorizontal: 13, paddingTop: 7, paddingBottom: 16 },
  header: { marginBottom: 5 },
  intro: { flexDirection: 'row', alignItems: 'center', marginBottom: 7 },
  icon: { width: 34, height: 34, backgroundColor: colors.soft, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  introText: { flex: 1 },
  quickCommands: { gap: 6, paddingBottom: 2 },
  quickCommand: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingVertical: 6, paddingHorizontal: 9 },
  quickCommandText: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  heading: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  bubble: { maxWidth: '89%', borderRadius: 14, padding: 10, marginVertical: 4 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primaryDark, borderBottomRightRadius: 4 },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  message: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  userMessage: { color: '#FFFFFF' },
  actionSummary: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, backgroundColor: '#EDF5EE', borderRadius: 9, padding: 8, marginTop: 8 },
  actionCopy: { flex: 1 },
  actionTitle: { color: colors.success, fontSize: 13, fontWeight: '800' },
  actionText: { color: '#4C6653', fontSize: 13, lineHeight: 18, marginTop: 3 },
  loadingCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 11, marginVertical: 6 },
  loadingCopy: { flex: 1 },
  loadingTitle: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  loadingText: { color: colors.muted, fontSize: 13, marginTop: 3 },
  errorPanel: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, backgroundColor: '#F9E8E6', marginHorizontal: 10, marginBottom: 6, padding: 9, borderRadius: 10 },
  errorCopy: { flex: 1 },
  errorTitle: { color: colors.danger, fontSize: 14, fontWeight: '800' },
  error: { color: '#843A38', fontSize: 13, lineHeight: 18, marginTop: 3 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 9, gap: 8, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  input: { flex: 1, backgroundColor: colors.background, borderRadius: 15, maxHeight: 96, paddingHorizontal: 13, paddingVertical: 11, color: colors.ink, fontSize: 15 },
  sendButton: { width: 44, height: 44, backgroundColor: colors.primaryDark, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.5 },
});
