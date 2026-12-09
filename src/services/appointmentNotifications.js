import { Platform } from 'react-native';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  SchedulableTriggerInputTypes,
  setNotificationCategoryAsync,
  setNotificationChannelAsync,
} from './notificationsApi';

const CHANNEL_ID = 'appointment-reminders';
const CATEGORY_ID = 'appointment-reminder';
const REMINDER_OFFSETS = [
  { milliseconds: 24 * 60 * 60 * 1000, label: '24 horas antes' },
  { milliseconds: 2 * 60 * 60 * 1000, label: '2 horas antes' },
  { milliseconds: 15 * 60 * 1000, label: '15 minutos antes' },
];

export async function getReminderPermission() {
  if (Platform.OS === 'web') {
    return { granted: false, canAskAgain: false, unsupported: true };
  }
  try {
    return await getPermissionsAsync();
  } catch {
    throw new Error('Não foi possível consultar a permissão de notificações neste aparelho.');
  }
}

export async function requestReminderPermission() {
  if (Platform.OS === 'web') {
    return {
      granted: false,
      canAskAgain: false,
      warning: 'Lembretes locais estão disponíveis no app Android ou iOS, não na versão web.',
    };
  }

  try {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Lembretes de agendamento',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#C99E47',
      });
    }

    await setNotificationCategoryAsync(CATEGORY_ID, [{
      identifier: 'open-to-confirm',
      buttonTitle: 'Abrir para confirmar',
      options: { opensAppToForeground: true },
    }]);

    const current = await getPermissionsAsync();
    const permission = current.granted ? current : await requestPermissionsAsync();
    if (!permission.granted) {
      return {
        granted: false,
        canAskAgain: permission.canAskAgain,
        warning: permission.canAskAgain
          ? 'A permissão foi recusada. Você pode ativar os lembretes em Configurações.'
          : 'As notificações estão bloqueadas. Ative-as nas configurações do aparelho.',
      };
    }
    return { granted: true, canAskAgain: permission.canAskAgain };
  } catch {
    return {
      granted: false,
      canAskAgain: false,
      warning: 'Não foi possível configurar notificações neste ambiente.',
    };
  }
}

export async function scheduleAppointmentReminders(appointment) {
  const appointmentDate = new Date(appointment?.date);
  if (appointment?.status !== 'scheduled' || appointment?.timeNotSet === true
    || !Number.isFinite(appointmentDate.getTime()) || appointmentDate <= new Date()) {
    return { ids: [], warning: '' };
  }
  if (Platform.OS === 'web') {
    return { ids: [], warning: 'Este ambiente não oferece notificações locais; o agendamento foi salvo sem lembretes.' };
  }

  const now = Date.now();
  const reminders = REMINDER_OFFSETS
    .map((offset) => ({
      ...offset,
      triggerDate: new Date(appointmentDate.getTime() - offset.milliseconds),
    }))
    .filter((reminder) => reminder.triggerDate.getTime() > now + 30_000);
  if (reminders.length === 0) return { ids: [], warning: '' };

  let currentPermission;
  try {
    currentPermission = await getPermissionsAsync();
  } catch {
    return {
      ids: [],
      warning: 'O agendamento foi salvo, mas não foi possível consultar a permissão de notificações.',
    };
  }
  if (!currentPermission.granted) {
    return {
      ids: [],
      warning: 'O agendamento foi salvo sem lembretes. Ative-os em Configurações antes de criar novos horários.',
    };
  }

  const ids = [];
  try {
    for (const reminder of reminders) {
      const time = appointmentDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const date = appointmentDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
      ids.push(await scheduleNotificationAsync({
        content: {
          title: 'Confirmação de horário',
          body: `Peça a confirmação de ${appointment.clientName} para ${appointment.service}, marcado para ${date} às ${time} (${reminder.label}).`,
          data: { appointmentId: appointment.id },
          categoryIdentifier: CATEGORY_ID,
          sound: 'default',
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DATE,
          date: reminder.triggerDate,
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
      }));
    }
    return { ids, warning: '' };
  } catch {
    await cancelAppointmentReminders(ids);
    return {
      ids: [],
      warning: 'O agendamento foi salvo, mas não foi possível programar todos os lembretes.',
    };
  }
}

export async function cancelAppointmentReminders(ids) {
  const validIds = Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && id) : [];
  if (validIds.length === 0 || Platform.OS === 'web') return { warning: '' };

  const results = await Promise.allSettled(
    validIds.map((id) => Promise.resolve().then(() => cancelScheduledNotificationAsync(id))),
  );
  return results.some((result) => result.status === 'rejected')
    ? { warning: 'Não foi possível cancelar um ou mais lembretes antigos.' }
    : { warning: '' };
}
