import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { ActivityIndicator, FlatList, Icon as Ionicons, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '../components/AdaptiveUI';
import AssistantTable, { formatAssistantText } from '../components/AssistantTable';
import EmptyState from '../components/EmptyState';
import { readAssistantAttachment } from '../services/assistantAttachments';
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
  CREATE_CLIENT: 'Cliente cadastrada',
  CREATE_APPOINTMENT: 'Agendamento salvo',
  UPDATE_APPOINTMENT: 'Agendamento atualizado',
  DELETE_APPOINTMENT: 'Agendamento cancelado',
  CREATE_SERVICE: 'Serviço registrado',
  RECORD_PAYMENT: 'Pagamento atualizado',
  BATCH: 'Ações processadas',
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

function appointmentDate(value, timeNotSet) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const normalizedValue = value.trim();
  const datePart = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(normalizedValue);
  const dateOnly = datePart && datePart[0] === normalizedValue;
  if (dateOnly || (timeNotSet && datePart)) {
    const [, year, month, day] = datePart;
    const date = new Date(Number(year), Number(month) - 1, Number(day), 12, 0, 0, 0);
    if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) {
      return null;
    }
    return { date, timeNotSet: true };
  }
  const date = validDate(value);
  if (!date) return null;
  if (timeNotSet) date.setHours(12, 0, 0, 0);
  return { date, timeNotSet: Boolean(timeNotSet) };
}

function validBirthday(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('A data de aniversário precisa estar no formato AAAA-MM-DD.');
  }
  const date = new Date(`${value}T00:00:00`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error('A IA retornou uma data de aniversário inválida.');
  }
  return value;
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

function createActionId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function applyAction(action, salon, methods) {
  if (!action || typeof action !== 'object') throw new Error('A IA retornou uma ação inválida.');

  if (action.type === 'CREATE_CLIENT') {
    const name = typeof action.name === 'string' ? action.name.trim() : '';
    if (!name) throw new Error('Informe o nome da cliente para concluir o cadastro.');
    if (action.phone !== undefined && typeof action.phone !== 'string') {
      throw new Error(`O telefone informado para ${name} é inválido.`);
    }
    if (action.email !== undefined && typeof action.email !== 'string') {
      throw new Error(`O e-mail informado para ${name} é inválido.`);
    }
    if (action.notes !== undefined && typeof action.notes !== 'string') {
      throw new Error(`As observações de ${name} são inválidas.`);
    }
    const client = await methods.addClient({
      name,
      phone: action.phone || '',
      email: action.email || '',
      notes: action.notes || action.observation || '',
      birthday: validBirthday(action.birthday),
    });
    return { summary: `Cliente ${client.name} cadastrada e salva no aparelho.`, client };
  }

  if (action.type === 'CREATE_APPOINTMENT') {
    const client = findClient(salon, action);
    if (action.timeNotSet !== undefined && typeof action.timeNotSet !== 'boolean') {
      throw new Error('A IA retornou uma indicação inválida sobre o horário.');
    }
    const scheduledDate = appointmentDate(action.date, action.timeNotSet === true);
    if (!client || typeof action.service !== 'string' || !action.service.trim() || !scheduledDate) {
      throw new Error('A IA retornou dados incompletos para criar o agendamento.');
    }
    const amount = validAmount(action.amount, 'agendamento');
    const paymentMethod = validPaymentMethod(action.paymentMethod || 'A definir');
    const result = await methods.addAppointment({
      id: createActionId('appointment'),
      clientId: client.id,
      clientName: client.name,
      service: action.service.trim(),
      date: scheduledDate.date.toISOString(),
      timeNotSet: scheduledDate.timeNotSet,
      status: 'scheduled',
      notes: typeof action.notes === 'string' ? action.notes : '',
      amount,
      paymentMethod,
    });
    return {
      summary: [
        `Agendamento de ${client.name} criado${scheduledDate.timeNotSet ? ' com horário a definir' : ''} e salvo no aparelho.`,
        result?.notificationWarning,
      ].filter(Boolean).join(' '),
      appointment: result?.appointment,
    };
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
    const result = await methods.updateAppointment(id, changes);
    return {
      summary: result?.notificationWarning
        ? `Agendamento de ${appointment.clientName} atualizado. ${result.notificationWarning}`
        : `Agendamento de ${appointment.clientName} atualizado e salvo no aparelho.`,
      appointment: { ...appointment, ...changes },
    };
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
    const result = await methods.deleteAppointment(id);
    return {
      summary: result?.notificationWarning
        ? `Agendamento de ${appointment.clientName} cancelado. ${result.notificationWarning}`
        : `Agendamento de ${appointment.clientName} cancelado e removido da agenda.`,
      removedAppointmentId: id,
    };
  }

  if (action.type === 'CREATE_SERVICE') {
    const client = findClient(salon, action);
    const completedAt = action.completedAt === undefined || action.completedAt === null || action.completedAt === ''
      ? new Date()
      : validDate(action.completedAt);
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
    const service = await methods.addClientService(client.id, {
      name: action.name.trim(),
      completedAt: completedAt.toISOString(),
      amount,
      paymentMethod,
      durationMinutes,
      notes: typeof action.notes === 'string' ? action.notes.trim() : '',
      ...(amountPaid === null ? {} : { amountPaid }),
    });
    return { summary: `${service.name} de ${client.name} registrado no histórico.`, service };
  }

  if (action.type === 'RECORD_PAYMENT') {
    const serviceId = action.serviceId;
    if (typeof serviceId !== 'string' || !salon.services.some((item) => item.id === serviceId)) {
      throw new Error('Não encontrei um serviço concluído para vincular este pagamento.');
    }
    const amountPaid = validAmount(action.amountPaid, 'pagamento');
    if (amountPaid === null) throw new Error('A IA não informou o valor recebido.');
    const paymentMethod = validPaymentMethod(action.paymentMethod);
    await methods.updateClientService(serviceId, { amountPaid, paymentMethod });
    return {
      summary: `Pagamento de ${service.name} atualizado e salvo no histórico financeiro.`,
      service: { ...service, amountPaid, paymentMethod },
    };
  }

  throw new Error('A IA retornou uma ação que ainda não é suportada.');
}

async function applyActions(actions, salon, methods) {
  const workingSalon = {
    ...salon,
    clients: [...salon.clients],
    appointments: [...salon.appointments],
    services: [...salon.services],
  };
  const results = [];
  let successCount = 0;

  for (const [index, action] of actions.entries()) {
    try {
      const applied = await applyAction(action, workingSalon, methods);
      successCount += 1;
      results.push(`${index + 1}. ${applied.summary}`);
      if (applied.client) workingSalon.clients.push(applied.client);
      if (applied.appointment) {
        const existingIndex = workingSalon.appointments.findIndex((item) => item.id === applied.appointment.id);
        if (existingIndex < 0) workingSalon.appointments.push(applied.appointment);
        else workingSalon.appointments[existingIndex] = applied.appointment;
      }
      if (applied.removedAppointmentId) {
        workingSalon.appointments = workingSalon.appointments.filter((item) => item.id !== applied.removedAppointmentId);
      }
      if (applied.service) {
        const existingIndex = workingSalon.services.findIndex((item) => item.id === applied.service.id);
        if (existingIndex < 0) workingSalon.services.push(applied.service);
        else workingSalon.services[existingIndex] = applied.service;
      }
    } catch (actionError) {
      results.push(`${index + 1}. Não foi aplicado: ${actionError.message || 'erro ao salvar esta ação.'}`);
    }
  }

  return {
    summary: results.join('\n'),
    successCount,
    failureCount: actions.length - successCount,
  };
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
  const [attachmentLoading, setAttachmentLoading] = useState(false);
  const [attachment, setAttachment] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (messages.length === 0) listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [messages.length]);

  const clearConversation = () => {
    if (loading || attachmentLoading) return;
    setMessages([]);
    setInput('');
    setAttachment(null);
    setError('');
    Keyboard.dismiss();
  };

  const pickAttachment = async () => {
    if (loading || attachmentLoading) return;
    Keyboard.dismiss();
    setError('');
    setAttachmentLoading(true);
    let selectedAsset = null;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      selectedAsset = result.assets?.[0] || null;
      if (!selectedAsset) throw new Error('Não foi possível acessar o arquivo selecionado.');
      const extracted = await readAssistantAttachment(selectedAsset);
      setAttachment(extracted);
    } catch (attachmentError) {
      const message = attachmentError.message || 'Não foi possível ler o arquivo selecionado.';
      if (selectedAsset) setAttachment({ name: selectedAsset.name || 'Arquivo anexado', text: '', warning: message });
      setError(message);
    } finally {
      setAttachmentLoading(false);
    }
  };

  const send = async () => {
    const message = input.trim();
    if (loading || attachmentLoading || (!message && !attachment)) return;
    if (attachment && !attachment.text) {
      setError(attachment.warning || 'O arquivo não contém texto legível para enviar.');
      return;
    }
    const currentAttachment = attachment;
    const requestMessage = message || 'Leia o arquivo anexado e resuma os pontos relevantes.';
    const visibleMessage = currentAttachment
      ? `${requestMessage}\nArquivo anexado: ${currentAttachment.name}`
      : requestMessage;
    const now = new Date();
    setInput('');
    setError('');
    setLoading(true);
    setMessages((current) => [...current, { id: `user-${Date.now()}`, text: visibleMessage, role: 'user' }]);

    try {
      const result = await sendAssistantMessage(requestMessage, {
        salonName: salon.preferences.salonName,
        currentDate: now.toISOString(),
        deviceLocalDateTime: now.toLocaleString('pt-BR'),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'fuso local',
        clients: salon.clients.map(({ id, name }) => ({ id, name })),
        appointments: salon.appointments.slice(-100).map(({
          id, clientId, clientName, service, date, status, clientConfirmed, serviceId, serviceDetails, timeNotSet,
        }) => ({
          id, clientId, clientName, service, date, status, serviceId,
          timeNotSet: Boolean(timeNotSet),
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
        attachment: currentAttachment ? { name: currentAttachment.name, text: currentAttachment.text } : undefined,
      });
      if (currentAttachment) setAttachment(null);
      let actionResult = null;
      if (result.actions.length > 0) {
        const currentSalon = latestSalon.current;
        actionResult = await applyActions(result.actions, currentSalon, {
          addClient: currentSalon.addClient,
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
        actionSummary: actionResult?.summary || '',
        actionType: result.actions.length === 1 ? result.actions[0].type : 'BATCH',
        actionSuccessCount: actionResult?.successCount || 0,
        actionFailureCount: actionResult?.failureCount || 0,
        actionRequestedCount: result.actions.length,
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
                  disabled={loading || attachmentLoading || (!messages.length && !error && !input && !attachment)}
                  style={[styles.clearButton, (loading || attachmentLoading || (!messages.length && !error && !input && !attachment)) && styles.clearButtonDisabled]}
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
                <View style={[styles.actionSummary, item.actionFailureCount > 0 && styles.actionSummaryWarning]}>
                  <Ionicons
                    name={item.actionFailureCount > 0 ? 'alert-circle' : 'checkmark-circle'}
                    size={17}
                    color={item.actionFailureCount > 0 ? colors.danger : colors.success}
                  />
                  <View style={styles.actionCopy}>
                    <Text style={styles.actionTitle}>
                      {item.actionFailureCount > 0
                        ? `${item.actionSuccessCount} de ${item.actionRequestedCount} ações aplicadas`
                        : Object.prototype.hasOwnProperty.call(actionTitles, item.actionType)
                        ? actionTitles[item.actionType]
                        : 'Alteração salva'}
                    </Text>
                    <Text style={[styles.actionText, item.actionFailureCount > 0 && styles.actionTextWarning]}>
                      {formatAssistantText(item.actionSummary)}
                    </Text>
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
          {!!attachment && (
            <View style={[styles.attachmentChip, attachment.warning && styles.attachmentChipWarning]}>
              <Ionicons
                name={attachment.warning ? 'alert-circle-outline' : 'document-text-outline'}
                size={19}
                color={attachment.warning ? colors.danger : colors.primary}
              />
              <View style={styles.attachmentInfo}>
                <Text numberOfLines={1} style={styles.attachmentName}>{attachment.name}</Text>
                <Text numberOfLines={2} style={styles.attachmentDetails}>
                  {attachment.warning
                    ? 'Não foi possível ler este arquivo.'
                    : `${attachment.pageCount ? `${attachment.pageCount} página(s) extraída(s)` : 'Texto extraído localmente'} · será enviado à Groq${attachment.truncated ? ' (conteúdo limitado)' : ''}`}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setAttachment(null);
                  setError('');
                }}
                disabled={loading || attachmentLoading}
                style={styles.removeAttachment}
                accessibilityRole="button"
                accessibilityLabel="Remover arquivo anexado"
              >
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            </View>
          )}
          <View style={styles.composerRow}>
            <Pressable
              onPress={pickAttachment}
              disabled={loading || attachmentLoading}
              style={[styles.attachButton, (loading || attachmentLoading) && styles.sendDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Anexar arquivo ou PDF"
            >
              {attachmentLoading
                ? <ActivityIndicator color={colors.primary} size="small" />
                : <Ionicons name="attach-outline" size={21} color={colors.primary} />}
            </Pressable>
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
            <Pressable
              onPress={send}
              disabled={(!input.trim() && !attachment) || loading || attachmentLoading}
              style={[styles.sendButton, ((!input.trim() && !attachment) || loading || attachmentLoading) && styles.sendDisabled]}
              accessibilityLabel="Enviar mensagem"
            >
              {loading
                ? <ActivityIndicator color={colors.onPrimary} size="small" />
                : <Ionicons name="arrow-up" size={21} color={colors.onPrimary} />}
            </Pressable>
          </View>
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
  actionSummaryWarning: { backgroundColor: colors.soft },
  actionCopy: { flex: 1 },
  actionTitle: { color: colors.success, fontSize: 13, fontWeight: '800' },
  actionText: { color: '#4C6653', fontSize: 13, lineHeight: 18, marginTop: 3 },
  actionTextWarning: { color: colors.ink },
  loadingCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 11, marginVertical: 6 },
  loadingCopy: { flex: 1 },
  loadingTitle: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  loadingText: { color: colors.muted, fontSize: 13, marginTop: 3 },
  errorPanel: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, backgroundColor: '#F9E8E6', marginHorizontal: 10, marginBottom: 6, padding: 9, borderRadius: 10 },
  errorCopy: { flex: 1 },
  errorTitle: { color: colors.danger, fontSize: 14, fontWeight: '800' },
  error: { color: '#843A38', fontSize: 13, lineHeight: 18, marginTop: 3 },
  composer: { paddingHorizontal: 12, paddingVertical: 9, gap: 7, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  attachmentChip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, paddingVertical: 7, paddingLeft: 9, paddingRight: 5 },
  attachmentChipWarning: { borderColor: colors.danger },
  attachmentInfo: { flex: 1 },
  attachmentName: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  attachmentDetails: { color: colors.muted, fontSize: 11, marginTop: 1 },
  removeAttachment: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  attachButton: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.border },
  input: { flex: 1, backgroundColor: colors.background, borderRadius: 15, maxHeight: 96, paddingHorizontal: 13, paddingVertical: 11, color: colors.ink, fontSize: 15 },
  sendButton: { width: 44, height: 44, backgroundColor: colors.primaryDark, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.5 },
});
