import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, FlatList, Icon as Ionicons, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '../components/AdaptiveUI';
import AssistantTable, { formatAssistantText } from '../components/AssistantTable';
import EmptyState from '../components/EmptyState';
import { sendAssistantMessage } from '../services/aiAssistant';
import { useSalon } from '../services/SalonContext';
import colors from '../theme';

const quickCommands = [
  { label: 'Criar', icon: 'add-outline', prompt: 'Quero criar um agendamento: ' },
  { label: 'Consultar', icon: 'search-outline', prompt: 'Quais são os próximos agendamentos?' },
  { label: 'Editar', icon: 'create-outline', prompt: 'Quero editar um agendamento: ' },
  { label: 'Cancelar', icon: 'close-circle-outline', prompt: 'Quero cancelar um agendamento: ' },
  { label: 'Lançar serviço', icon: 'cut-outline', prompt: 'Quero registrar um serviço concluído: ' },
  { label: 'Pagamento', icon: 'cash-outline', prompt: 'Quero registrar um pagamento: ' },
  { label: 'Pagamentos', icon: 'cash-outline', prompt: 'Mostre os pagamentos recentes em uma tabela com cliente, serviço, valor e forma de pagamento.' },
  { label: 'Horários', icon: 'time-outline', prompt: 'Resuma em uma tabela os próximos agendamentos por dia e horário.' },
];

const paymentMethods = ['Pix', 'Dinheiro', 'Crédito', 'Débito', 'A definir'];
const actionTitles = {
  CREATE_APPOINTMENT: 'Agendamento salvo',
  UPDATE_APPOINTMENT: 'Agendamento atualizado',
  DELETE_APPOINTMENT: 'Agendamento cancelado',
  CREATE_SERVICE: 'Serviço registrado',
  RECORD_PAYMENT: 'Pagamento atualizado',
};

function findClient(salon, action) {
  if (typeof action.clientId === 'string') {
    const byId = salon.clients.find((item) => item.id === action.clientId);
    if (byId) return byId;
  }
  if (typeof action.clientName !== 'string') return null;
  const normalize = (value) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  return salon.clients.find((item) => normalize(item.name) === normalize(action.clientName));
}

function validDate(value) {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function validAmount(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) throw new Error(`O valor de ${label} informado pela IA é inválido.`);
  return amount;
}

function validPaymentMethod(value) {
  if (typeof value !== 'string' || !paymentMethods.includes(value)) {
    throw new Error('Escolha uma forma de pagamento válida: Pix, Dinheiro, Crédito, Débito ou A definir.');
  }
  return value;
}

function applyAction(action, salon, methods) {
  if (!action || typeof action !== 'object') return null;

  if (action.type === 'CREATE_APPOINTMENT') {
    const client = findClient(salon, action);
    const date = validDate(action.date);
    if (!client || typeof action.service !== 'string' || !action.service.trim() || !date) {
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
    if (action.service !== undefined) {
      if (typeof action.service !== 'string' || !action.service.trim()) {
        throw new Error('A IA retornou um nome de serviço inválido para a edição.');
      }
      changes.service = action.service.trim();
    }
    if (action.date !== undefined) {
      const date = validDate(action.date);
      if (!date) throw new Error('A IA retornou uma data inválida para a edição.');
      changes.date = date.toISOString();
    }
    if (!Object.keys(changes).length) throw new Error('A IA não informou alterações válidas para o agendamento.');
    return methods.updateAppointment(id, changes).then((result) => result?.notificationWarning
      ? `Agendamento atualizado. ${result.notificationWarning}`
      : 'Agendamento atualizado e salvo no aparelho.');
  }

  if (action.type === 'DELETE_APPOINTMENT') {
    const id = action.appointmentId;
    const appointment = salon.appointments.find((item) => item.id === id);
    if (typeof id !== 'string' || !appointment) {
      throw new Error('Não encontrei o agendamento que a IA tentou excluir.');
    }
    if (appointment.status === 'completed') {
      throw new Error('A IA não exclui atendimentos concluídos para preservar o histórico financeiro. Edite esse atendimento manualmente.');
    }
    return methods.deleteAppointment(id).then((result) => result?.notificationWarning
      ? `Agendamento cancelado. ${result.notificationWarning}`
      : 'Agendamento cancelado e removido da agenda.');
  }

  if (action.type === 'CREATE_SERVICE') {
    const client = findClient(salon, action);
    const completedAt = validDate(action.completedAt);
    if (!client || typeof action.name !== 'string' || !action.name.trim() || !completedAt) {
      throw new Error('A IA retornou dados incompletos para registrar o serviço.');
    }
    const amount = validAmount(action.amount, 'serviço');
    const amountPaid = validAmount(action.amountPaid, 'recebido');
    const paymentMethod = validPaymentMethod(action.paymentMethod || 'A definir');
    const durationMinutes = action.durationMinutes == null ? null : Number(action.durationMinutes);
    if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes <= 0)) {
      throw new Error('A duração do serviço precisa ser um número inteiro de minutos.');
    }
    return methods.addClientService(client.id, {
      name: action.name.trim(),
      completedAt: completedAt.toISOString(),
      amount,
      paymentMethod,
      durationMinutes,
      notes: typeof action.notes === 'string' ? action.notes.trim() : '',
      ...(amountPaid === null ? {} : { amountPaid }),
    }).then(() => 'Serviço registrado no histórico e salvo no aparelho.');
  }

  if (action.type === 'RECORD_PAYMENT') {
    const serviceId = action.serviceId;
    if (typeof serviceId !== 'string' || !salon.services.some((item) => item.id === serviceId)) {
      throw new Error('Não encontrei um serviço concluído para vincular este pagamento.');
    }
    const amountPaid = validAmount(action.amountPaid, 'pagamento');
    if (amountPaid === null) throw new Error('A IA não informou o valor recebido.');
    const paymentMethod = validPaymentMethod(action.paymentMethod);
    return methods.updateClientService(serviceId, { amountPaid, paymentMethod }).then(() => (
      'Pagamento atualizado e salvo no histórico financeiro.'
    ));
  }

  throw new Error('A IA retornou uma ação que ainda não é suportada.');
}

export default function AssistantScreen() {
  const salon = useSalon();
  const latestSalon = useRef(salon);
  latestSalon.current = salon;
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (messages.length === 0) listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [messages.length]);

  const clearConversation = () => {
    if (loading) return;
    setMessages([]);
    setInput('');
    setError('');
    Keyboard.dismiss();
  };

  const send = async () => {
    const message = input.trim();
    if (!message || loading) return;
    const now = new Date();
    setInput('');
    setError('');
    setLoading(true);
    setMessages((current) => [...current, { id: `user-${Date.now()}`, text: message, role: 'user' }]);

    try {
      const result = await sendAssistantMessage(message, {
        salonName: salon.preferences.salonName,
        currentDate: now.toISOString(),
        deviceLocalDateTime: now.toLocaleString('pt-BR'),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'fuso local',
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
          completedAt, amount, amountPaid, paymentMethod, durationMinutes,
          notes: typeof notes === 'string' ? notes.slice(0, 400) : '',
        })),
      }, {
        model: salon.preferences.aiModel,
        history: messages.slice(-10).map(({ role, text }) => ({ role, content: text })),
      });
      let actionNote = '';
      if (result.action) {
        const currentSalon = latestSalon.current;
        actionNote = await applyAction(result.action, currentSalon, {
          addAppointment: currentSalon.addAppointment,
          updateAppointment: currentSalon.updateAppointment,
          deleteAppointment: currentSalon.deleteAppointment,
          addClientService: currentSalon.addClientService,
          updateClientService: currentSalon.updateClientService,
        });
      }
      setMessages((current) => [...current, {
        id: `assistant-${Date.now()}`,
        text: result.reply,
        role: 'assistant',
        actionSummary: actionNote,
        actionType: result.action?.type || '',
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
              <View style={styles.headerTop}>
              <View style={styles.intro}>
                <View style={styles.icon}><Ionicons name="sparkles" size={17} color={colors.primary} /></View>
                <View style={styles.introText}>
                  <Text style={styles.heading}>IA Secretária</Text>
                  <Text style={styles.subtitle}>Agenda, serviços e perguntas de acompanhamento</Text>
                </View>
              </View>
                <Pressable
                  onPress={clearConversation}
                  disabled={loading || (!messages.length && !error && !input)}
                  style={[styles.clearButton, (loading || (!messages.length && !error && !input)) && styles.clearButtonDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Limpar conversa atual"
                  accessibilityHint="Apaga as mensagens deste chat e volta ao início"
                >
                  <Ionicons name="trash-outline" size={16} color={colors.primary} />
                  <Text style={styles.clearButtonText}>Limpar</Text>
                </Pressable>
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
          ListEmptyComponent={<EmptyState compact title="Como posso ajudar?" message={'Ex.: “Agendar Maria amanhã às 14h para escova”. Configure sua chave da Groq em Configurações.'} />}
          renderItem={({ item }) => (
            <View style={[
              styles.bubble,
              item.role === 'user' ? styles.userBubble : styles.assistantBubble,
              item.role === 'assistant' && item.table && styles.tableBubble,
            ]}>
              <Text style={[styles.message, item.role === 'user' && styles.userMessage]}>
                {item.role === 'assistant' ? formatAssistantText(item.text) : item.text}
              </Text>
              {item.role === 'assistant' && <AssistantTable table={item.table} />}
              {!!item.actionSummary && (
                <View style={styles.actionSummary}>
                  <Ionicons name="checkmark-circle" size={17} color={colors.success} />
                  <View style={styles.actionCopy}>
                    <Text style={styles.actionTitle}>
                      {Object.prototype.hasOwnProperty.call(actionTitles, item.actionType)
                        ? actionTitles[item.actionType]
                        : 'Alteração salva'}
                    </Text>
                    <Text style={styles.actionText}>{formatAssistantText(item.actionSummary)}</Text>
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
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 7 },
  intro: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  icon: { width: 34, height: 34, backgroundColor: colors.soft, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  introText: { flex: 1 },
  quickCommands: { gap: 6, paddingBottom: 2 },
  quickCommand: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingVertical: 6, paddingHorizontal: 9 },
  quickCommandText: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  heading: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  clearButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  clearButtonText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  clearButtonDisabled: { opacity: 0.48 },
  bubble: { maxWidth: '89%', borderRadius: 14, padding: 9, marginVertical: 3 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primaryDark, borderBottomRightRadius: 4 },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  tableBubble: { alignSelf: 'stretch', width: '100%', maxWidth: '100%' },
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
