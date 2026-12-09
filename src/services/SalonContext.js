import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { initialSalonData } from '../data/mockData';
import { normalizeClientPhotos } from './clientPhotos';
import { parseCurrencyInput, toCurrencyNumber } from './currency';
import { normalizeSalonData } from './dataNormalization';
import { cancelAppointmentReminders, requestReminderPermission, scheduleAppointmentReminders } from './appointmentNotifications';
import { renameClientPhotoFile, restoreClientPhotoFile } from './photoPicker';
import { loadSalonData, saveSalonData } from './storage';

const SalonContext = createContext(null);

function notificationWarning(...warnings) {
  return [...new Set(warnings.filter(Boolean))].join(' ');
}

function detailsFromService(record = {}) {
  return {
    amount: record.amount ?? null,
    amountPaid: record.amountPaid ?? null,
    durationMinutes: record.durationMinutes ?? null,
    paymentMethod: record.paymentMethod || '',
    notes: record.notes || '',
  };
}

function parseOptionalCurrency(value, label) {
  const parsed = parseCurrencyInput(value);
  if (!parsed.valid) throw new Error(`${label} deve ser um valor válido em Real.`);
  return parsed.amount;
}

function hasConfirmedPaymentMethod(value) {
  return typeof value === 'string'
    && Boolean(value.trim())
    && value.trim().toLocaleLowerCase('pt-BR') !== 'a definir';
}

export function SalonProvider({ children }) {
  const [data, setData] = useState({ clients: [], appointments: [], services: [], preferences: initialSalonData.preferences });
  const dataRef = useRef(data);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadSalonData()
      .then((loaded) => {
        if (active) {
          dataRef.current = loaded;
          setData(loaded);
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Tente abrir o aplicativo novamente.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const commit = useCallback(async (nextData) => {
    const previousData = dataRef.current;
    let optimisticData = null;
    try {
      const normalizedData = normalizeSalonData(nextData);
      optimisticData = normalizedData;
      dataRef.current = normalizedData;
      setData(normalizedData);
      await saveSalonData(normalizedData);
      setError('');
    } catch (saveError) {
      if (!optimisticData || dataRef.current === optimisticData) {
        dataRef.current = previousData;
        setData(previousData);
      }
      setError(saveError.message || 'Não foi possível salvar as alterações.');
      throw saveError;
    }
  }, []);

  const updateAppointment = useCallback(async (id, changes) => {
    const currentData = dataRef.current;
    const appointment = currentData.appointments.find((item) => item.id === id);
    if (!appointment) throw new Error('Agendamento não encontrado.');
    const client = currentData.clients.find((item) => item.id === (changes.clientId || appointment.clientId));
    if (!client) throw new Error('Selecione uma cliente cadastrada para este agendamento.');
    const existingService = currentData.services.find((item) => item.appointmentId === id);
    const amount = changes.amount === undefined
      ? toCurrencyNumber(appointment.amount) ?? toCurrencyNumber(existingService?.amount)
      : parseOptionalCurrency(changes.amount, 'O valor previsto');
    const paymentMethod = typeof changes.paymentMethod === 'string' && changes.paymentMethod.trim()
      ? changes.paymentMethod.trim()
      : appointment.paymentMethod || existingService?.paymentMethod || 'A definir';
    const updatedAppointment = {
      ...appointment,
      ...changes,
      clientId: client.id,
      clientName: client.name,
      timeNotSet: changes.timeNotSet === undefined
        ? changes.date === undefined && appointment.timeNotSet === true
        : changes.timeNotSet === true,
      amount,
      paymentMethod,
    };
    if (updatedAppointment.status === 'completed') {
      updatedAppointment.previousStatus = appointment.status === 'completed'
        ? appointment.previousStatus || 'scheduled'
        : appointment.status;
      updatedAppointment.serviceDetails = {
        ...detailsFromService(existingService),
        ...detailsFromService(appointment.serviceDetails),
        ...(changes.serviceDetails || {}),
        amount,
        paymentMethod,
      };
    } else {
      delete updatedAppointment.previousStatus;
      if (appointment.status === 'completed' && existingService && !updatedAppointment.serviceDetails) {
        updatedAppointment.serviceDetails = detailsFromService(existingService);
      }
    }
    const services = updatedAppointment.status === 'completed'
      ? [...currentData.services.filter((item) => item.appointmentId !== id), {
        ...existingService,
        id: existingService?.id || `service-${id}`,
        appointmentId: id,
        clientId: updatedAppointment.clientId,
        clientName: updatedAppointment.clientName,
        name: updatedAppointment.service,
        completedAt: changes.date || existingService?.completedAt || new Date().toISOString(),
        amount,
        paymentMethod,
        ...(updatedAppointment.serviceDetails || {}),
      }]
      : currentData.services.filter((item) => item.appointmentId !== id);
    const reminder = updatedAppointment.status === 'scheduled'
      ? await scheduleAppointmentReminders(updatedAppointment)
      : { ids: [], warning: '' };
    updatedAppointment.notificationIds = reminder.ids;
    try {
      await commit({
        ...currentData,
        appointments: currentData.appointments.map((item) => item.id === id ? updatedAppointment : item),
        services,
      });
    } catch (saveError) {
      await cancelAppointmentReminders(reminder.ids);
      throw saveError;
    }
    const cancellation = await cancelAppointmentReminders(appointment.notificationIds);
    return { notificationWarning: notificationWarning(reminder.warning, cancellation.warning) };
  }, [commit]);

  const completeAppointment = useCallback(async (id, serviceDetails = {}) => {
    const appointment = data.appointments.find((item) => item.id === id);
    if (!appointment) throw new Error('Agendamento não encontrado.');
    const existingService = data.services.find((item) => item.appointmentId === id);
    const rawDuration = serviceDetails.durationMinutes;
    const rawPrice = serviceDetails.amount;
    const rawAmount = serviceDetails.amountPaid;
    const duration = rawDuration === null || rawDuration === undefined || rawDuration === '' ? null : Number(rawDuration);
    const price = rawPrice === null || rawPrice === undefined || rawPrice === ''
      ? toCurrencyNumber(appointment.amount) ?? toCurrencyNumber(existingService?.amount)
      : parseOptionalCurrency(rawPrice, 'O valor previsto do serviço');
    const paymentMethod = typeof serviceDetails.paymentMethod === 'string' && serviceDetails.paymentMethod.trim()
      ? serviceDetails.paymentMethod.trim()
      : appointment.paymentMethod || existingService?.paymentMethod || 'A definir';
    const amount = rawAmount === undefined
      ? price !== null && hasConfirmedPaymentMethod(paymentMethod) ? price : null
      : parseOptionalCurrency(rawAmount, 'O valor recebido');
    const details = {
      notes: typeof serviceDetails.notes === 'string' ? serviceDetails.notes.trim() : '',
      amount: price,
      durationMinutes: Number.isInteger(duration) && duration > 0
        ? duration
        : null,
      amountPaid: amount,
      paymentMethod,
    };
    const completedAt = existingService?.completedAt || new Date().toISOString();
    const updatedAppointment = {
      ...appointment,
      status: 'completed',
      notificationIds: [],
      previousStatus: appointment.status === 'completed'
        ? appointment.previousStatus || 'scheduled'
        : appointment.status,
      amount: details.amount,
      paymentMethod: details.paymentMethod,
      serviceDetails: details,
    };
    const service = {
      ...existingService,
      id: existingService?.id || `service-${id}`,
      appointmentId: id,
      clientId: updatedAppointment.clientId,
      clientName: updatedAppointment.clientName,
      name: updatedAppointment.service,
      completedAt,
      ...details,
    };
    await commit({
      ...data,
      appointments: data.appointments.map((item) => item.id === id ? updatedAppointment : item),
      services: [...data.services.filter((item) => item.appointmentId !== id), service],
    });
    const cancellation = await cancelAppointmentReminders(appointment.notificationIds);
    return { notificationWarning: cancellation.warning };
  }, [commit, data]);

  const reopenAppointment = useCallback(async (id) => {
    const appointment = data.appointments.find((item) => item.id === id);
    if (!appointment) throw new Error('Agendamento não encontrado.');
    if (appointment.status !== 'completed') throw new Error('Este agendamento não está concluído.');
    const existingService = data.services.find((item) => item.appointmentId === id);
    const restoredStatus = appointment.previousStatus && appointment.previousStatus !== 'completed'
      ? appointment.previousStatus
      : 'scheduled';
    const updatedAppointment = {
      ...appointment,
      status: restoredStatus,
      notificationIds: [],
      ...(!appointment.serviceDetails && existingService ? {
        serviceDetails: detailsFromService(existingService),
      } : {}),
    };
    const reminder = restoredStatus === 'scheduled'
      ? await scheduleAppointmentReminders(updatedAppointment)
      : { ids: [], warning: '' };
    updatedAppointment.notificationIds = reminder.ids;
    delete updatedAppointment.previousStatus;
    try {
      await commit({
        ...data,
        appointments: data.appointments.map((item) => item.id === id ? updatedAppointment : item),
        services: data.services.filter((item) => item.appointmentId !== id),
      });
    } catch (saveError) {
      await cancelAppointmentReminders(reminder.ids);
      throw saveError;
    }
    const cancellation = await cancelAppointmentReminders(appointment.notificationIds);
    return { notificationWarning: notificationWarning(reminder.warning, cancellation.warning) };
  }, [commit, data]);

  const addAppointment = useCallback(async (appointment) => {
    const currentData = dataRef.current;
    const client = currentData.clients.find((item) => item.id === appointment.clientId);
    if (!client) throw new Error('Selecione uma cliente cadastrada para este agendamento.');
    const amount = parseOptionalCurrency(appointment.amount, 'O valor previsto');
    const linkedAppointment = {
      ...appointment,
      clientId: client.id,
      clientName: client.name,
      amount,
      paymentMethod: typeof appointment.paymentMethod === 'string' && appointment.paymentMethod.trim()
        ? appointment.paymentMethod.trim()
        : 'A definir',
    };
    const reminder = await scheduleAppointmentReminders(linkedAppointment);
    const appointmentWithReminders = { ...linkedAppointment, notificationIds: reminder.ids };
    try {
      await commit({ ...currentData, appointments: [...currentData.appointments, appointmentWithReminders] });
    } catch (saveError) {
      await cancelAppointmentReminders(reminder.ids);
      throw saveError;
    }
    return {
      notificationWarning: reminder.warning,
      scheduledCount: reminder.ids.length,
      appointment: appointmentWithReminders,
    };
  }, [commit]);

  const deleteAppointment = useCallback(async (id) => {
    const currentData = dataRef.current;
    const appointment = currentData.appointments.find((item) => item.id === id);
    if (!appointment) throw new Error('Agendamento não encontrado.');
    await commit({
      ...currentData,
      appointments: currentData.appointments.filter((item) => item.id !== id),
      services: currentData.services.filter((item) => item.appointmentId !== id),
    });
    const cancellation = await cancelAppointmentReminders(appointment.notificationIds);
    return { notificationWarning: cancellation.warning };
  }, [commit]);

  const enableAppointmentReminders = useCallback(async () => {
    const permission = await requestReminderPermission();
    if (!permission.granted) {
      return { scheduledCount: 0, notificationWarning: permission.warning };
    }

    const toSchedule = data.appointments.filter((appointment) => (
      appointment.status === 'scheduled'
      && new Date(appointment.date) > new Date()
    ));
    const scheduled = new Map();
    const warnings = [];
    for (const appointment of toSchedule) {
      const result = await scheduleAppointmentReminders(appointment);
      if (result.warning) warnings.push(result.warning);
      if (result.ids.length > 0) scheduled.set(appointment.id, result.ids);
    }

    if (scheduled.size > 0) {
      const appointments = data.appointments.map((appointment) => (
        scheduled.has(appointment.id)
          ? { ...appointment, notificationIds: scheduled.get(appointment.id) }
          : appointment
      ));
      try {
        await commit({ ...data, appointments });
      } catch (saveError) {
        await cancelAppointmentReminders([...scheduled.values()].flat());
        throw saveError;
      }
    }
    const oldIds = toSchedule
      .filter((appointment) => scheduled.has(appointment.id))
      .flatMap((appointment) => appointment.notificationIds || []);
    const cancellation = await cancelAppointmentReminders(oldIds);
    if (cancellation.warning) warnings.push(cancellation.warning);
    return {
      scheduledCount: scheduled.size,
      notificationWarning: notificationWarning(...warnings),
    };
  }, [commit, data]);

  const markAppointmentConfirmed = useCallback(async (id) => {
    const appointment = data.appointments.find((item) => item.id === id);
    if (!appointment) throw new Error('Agendamento não encontrado.');
    await commit({
      ...data,
      appointments: data.appointments.map((item) => item.id === id
        ? { ...item, clientConfirmed: true }
        : item),
    });
  }, [commit, data]);

  const addClient = useCallback(async (details) => {
    const currentData = dataRef.current;
    const name = typeof details.name === 'string' ? details.name.trim() : '';
    if (!name) throw new Error('Informe o nome da cliente.');

    const normalizeText = (value) => String(value || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR');
    const phone = typeof details.phone === 'string' ? details.phone.trim() : '';
    const email = typeof details.email === 'string' ? details.email.trim() : '';
    const normalizedName = normalizeText(name);
    const normalizedPhone = phone.replace(/\D/g, '');
    const normalizedEmail = normalizeText(email);
    const duplicate = currentData.clients.some((client) => (
      normalizeText(client.name) === normalizedName
      || (normalizedPhone && String(client.phone || '').replace(/\D/g, '') === normalizedPhone)
      || (normalizedEmail && normalizeText(client.email) === normalizedEmail)
    ));

    if (duplicate) {
      throw new Error('Já existe uma cliente com esse nome, telefone ou e-mail. Confira os cadastros antes de continuar.');
    }

    let id = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    while (currentData.clients.some((client) => client.id === id)) {
      id = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    const client = {
      id,
      name,
      phone,
      email,
      notes: typeof details.notes === 'string' ? details.notes.trim() : '',
      birthday: typeof details.birthday === 'string' ? details.birthday : '',
      avatar: typeof details.avatar === 'string' ? details.avatar : '',
      photos: [],
    };

    await commit({ ...currentData, clients: [...currentData.clients, client] });
    return client;
  }, [commit]);

  const addClientPhoto = useCallback(async (clientId, photo) => {
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para salvar a foto.');
    const newPhotos = normalizeClientPhotos([{ ...photo, clientId }], clientId);
    if (newPhotos.length === 0) throw new Error('A foto selecionada não possui um endereço de imagem válido.');
    const photos = normalizeClientPhotos([
      ...(Array.isArray(client.photos) ? client.photos : []),
      newPhotos[0],
    ], clientId);

    await commit({
      ...data,
      clients: data.clients.map((item) => item.id === clientId
        ? { ...item, photos }
        : item),
    });
  }, [commit, data]);

  const addClientPhotos = useCallback(async (clientId, photos) => {
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para salvar as fotos.');
    if (!Array.isArray(photos) || photos.length === 0) return;
    const newPhotos = normalizeClientPhotos(photos.map((photo) => ({ ...photo, clientId })), clientId);
    if (newPhotos.length !== photos.length) {
      throw new Error('Uma ou mais fotos selecionadas não possuem um endereço de imagem válido.');
    }
    const savedPhotos = normalizeClientPhotos([
      ...(Array.isArray(client.photos) ? client.photos : []),
      ...newPhotos,
    ], clientId);
    await commit({
      ...data,
      clients: data.clients.map((item) => item.id === clientId
        ? { ...item, photos: savedPhotos }
        : item),
    });
  }, [commit, data]);

  const deleteClientPhoto = useCallback(async (clientId, photoId) => {
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para excluir a foto.');
    const photos = normalizeClientPhotos(client.photos, clientId);
    if (!photos.some((photo) => photo.id === photoId)) {
      throw new Error('Foto não encontrada no histórico da cliente.');
    }

    const linkedService = data.services.find((service) => (
      service.sourcePhotoId === photoId && service.clientId === clientId
    ));
    await commit({
      ...data,
      clients: data.clients.map((item) => item.id === clientId
        ? { ...item, photos: photos.filter((photo) => photo.id !== photoId) }
        : item),
      services: linkedService
        ? data.services.filter((service) => service.id !== linkedService.id)
        : data.services,
    });
  }, [commit, data]);

  const updateClientPhotoService = useCallback(async (clientId, photoId, serviceId) => {
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para editar a foto.');
    const service = serviceId
      ? data.services.find((item) => item.id === serviceId && item.clientId === clientId)
      : null;
    if (serviceId && !service) throw new Error('Selecione um serviço válido desta cliente.');
    const photos = normalizeClientPhotos(client.photos, clientId);
    const photo = photos.find((item) => item.id === photoId);
    if (!photo) {
      throw new Error('Foto não encontrada no histórico da cliente.');
    }
    const generatedPhotoService = data.services.find((item) => (
      item.sourcePhotoId === photoId && item.clientId === clientId
    ));

    await commit({
      ...data,
      clients: data.clients.map((item) => item.id === clientId
        ? {
          ...item,
          photos: photos.map((photo) => photo.id === photoId
            ? {
              ...photo,
              ...(service ? { serviceId: service.id, service: service.name } : { serviceId: undefined, service: '' }),
            }
            : photo),
        }
        : item),
      services: generatedPhotoService && generatedPhotoService.id !== service?.id
        ? data.services.filter((item) => item.id !== generatedPhotoService.id)
        : data.services,
    });
  }, [commit, data]);

  const updateClientPhotoTitle = useCallback(async (clientId, photoId, title) => {
    const currentData = dataRef.current;
    const client = currentData.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para editar a foto.');
    const normalizedTitle = typeof title === 'string' ? title.trim() : '';
    if (!normalizedTitle) throw new Error('Informe um nome para esta foto.');
    if (normalizedTitle.length > 100 || /[\u0000-\u001f\u007f]/.test(normalizedTitle)) {
      throw new Error('O nome da imagem deve ter no máximo 100 caracteres e não pode conter caracteres de controle.');
    }
    const photos = normalizeClientPhotos(client.photos, clientId);
    const photo = photos.find((item) => item.id === photoId);
    if (!photo) throw new Error('Foto não encontrada no histórico da cliente.');

    const renamedFile = await renameClientPhotoFile(photo.image, normalizedTitle, photo.id);
    try {
      await commit({
        ...currentData,
        clients: currentData.clients.map((item) => item.id === clientId
          ? {
            ...item,
            photos: photos.map((itemPhoto) => itemPhoto.id === photoId
              ? { ...itemPhoto, title: normalizedTitle, image: renamedFile.uri }
              : itemPhoto),
          }
          : item),
      });
    } catch (saveError) {
      if (renamedFile.previousUri) {
        try {
          await restoreClientPhotoFile(renamedFile.uri, renamedFile.previousUri);
        } catch (restoreError) {
          throw new Error(`${saveError.message || 'Não foi possível salvar o novo nome.'} ${restoreError.message}`);
        }
      }
      throw saveError;
    }
  }, [commit]);

  const addClientService = useCallback(async (clientId, details) => {
    const currentData = dataRef.current;
    const client = currentData.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para registrar o serviço.');
    const name = typeof details.name === 'string' ? details.name.trim() : '';
    if (!name) throw new Error('Informe o nome do serviço.');
    const completedAt = typeof details.completedAt === 'string' && Number.isFinite(Date.parse(details.completedAt))
      ? details.completedAt
      : new Date().toISOString();
    const amount = parseOptionalCurrency(details.amount, 'O valor do serviço');
    const paymentMethod = typeof details.paymentMethod === 'string' ? details.paymentMethod.trim() : '';
    const amountPaid = details.amountPaid === undefined
      ? amount !== null && hasConfirmedPaymentMethod(paymentMethod) ? amount : null
      : parseOptionalCurrency(details.amountPaid, 'O valor recebido');
    const durationMinutes = details.durationMinutes == null || details.durationMinutes === '' ? null : Number(details.durationMinutes);
    if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes <= 0)) {
      throw new Error('A duração deve ser informada em minutos inteiros.');
    }

    let id = `service-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    while (currentData.services.some((service) => service.id === id)) {
      id = `service-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    const service = {
      id,
      clientId: client.id,
      clientName: client.name,
      name,
      completedAt,
      status: 'completed',
      amount,
      amountPaid,
      durationMinutes,
      paymentMethod,
      notes: typeof details.notes === 'string' ? details.notes.trim() : '',
    };
    await commit({ ...currentData, services: [...currentData.services, service] });
    return service;
  }, [commit]);

  const updateClientService = useCallback(async (id, changes) => {
    const currentData = dataRef.current;
    const service = currentData.services.find((item) => item.id === id);
    if (!service) throw new Error('Serviço não encontrado.');
    const client = currentData.clients.find((item) => item.id === service.clientId);
    if (!client) throw new Error('A cliente vinculada ao serviço não foi encontrada.');
    const name = typeof changes.name === 'string' ? changes.name.trim() : service.name;
    if (!name) throw new Error('Informe o nome do serviço.');
    const completedAt = typeof changes.completedAt === 'string' && Number.isFinite(Date.parse(changes.completedAt))
      ? changes.completedAt
      : service.completedAt;
    const updatedService = {
      ...service,
      ...changes,
      clientId: client.id,
      clientName: client.name,
      name,
      completedAt,
      amount: changes.amount === undefined
        ? toCurrencyNumber(service.amount)
        : parseOptionalCurrency(changes.amount, 'O valor do serviço'),
      amountPaid: changes.amountPaid === undefined
        ? toCurrencyNumber(service.amountPaid)
        : parseOptionalCurrency(changes.amountPaid, 'O valor recebido'),
      durationMinutes: changes.durationMinutes === undefined
        ? service.durationMinutes ?? null
        : changes.durationMinutes == null || changes.durationMinutes === '' ? null : Number(changes.durationMinutes),
      paymentMethod: typeof changes.paymentMethod === 'string' ? changes.paymentMethod : service.paymentMethod || '',
      notes: typeof changes.notes === 'string' ? changes.notes.trim() : service.notes || '',
    };
    if (updatedService.durationMinutes != null && (!Number.isInteger(updatedService.durationMinutes) || updatedService.durationMinutes <= 0)) {
      throw new Error('A duração deve ser informada em minutos inteiros.');
    }
    const serviceDetails = {
      amount: updatedService.amount,
      amountPaid: updatedService.amountPaid,
      durationMinutes: updatedService.durationMinutes,
      paymentMethod: updatedService.paymentMethod,
      notes: updatedService.notes,
    };
    await commit({
      ...currentData,
      appointments: currentData.appointments.map((appointment) => appointment.id === service.appointmentId
        ? {
          ...appointment,
          service: name,
          date: completedAt,
          amount: updatedService.amount,
          paymentMethod: updatedService.paymentMethod,
          serviceDetails,
        }
        : appointment),
      services: currentData.services.map((item) => item.id === id ? updatedService : item),
      clients: currentData.clients.map((item) => item.id === client.id
        ? {
          ...item,
          photos: (item.photos || []).map((photo) => photo.serviceId === id
            ? {
              ...photo,
              service: name,
              ...(service.sourcePhotoId === photo.id ? { date: completedAt } : {}),
            }
            : photo),
        }
        : item),
    });
  }, [commit]);

  const deleteClientService = useCallback(async (id) => {
    const service = data.services.find((item) => item.id === id);
    if (!service) throw new Error('Serviço não encontrado.');
    const appointment = data.appointments.find((item) => item.id === service.appointmentId);
    await commit({
      ...data,
      appointments: appointment
        ? data.appointments.filter((item) => item.id !== appointment.id)
        : data.appointments,
      services: data.services.filter((item) => item.id !== id),
      clients: data.clients.map((client) => ({
        ...client,
        photos: (client.photos || []).map((photo) => photo.serviceId === id
          ? { ...photo, serviceId: undefined, service: '' }
          : photo),
      })),
    });
    const cancellation = await cancelAppointmentReminders(appointment?.notificationIds);
    return { notificationWarning: cancellation.warning };
  }, [commit, data]);

  const updateClient = useCallback(async (clientId, changes) => {
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada.');
    const updatedClient = { ...client, ...changes };

    await commit({
      ...data,
      clients: data.clients.map((item) => item.id === clientId ? updatedClient : item),
      appointments: data.appointments.map((item) => item.clientId === clientId
        ? { ...item, clientName: updatedClient.name }
        : item),
      services: data.services.map((item) => item.clientId === clientId
        ? { ...item, clientName: updatedClient.name }
        : item),
    });
  }, [commit, data]);

  const updatePreferences = useCallback(async (preferences) => {
    await commit({ ...data, preferences: { ...data.preferences, ...preferences } });
  }, [commit, data]);

  const restoreDemoData = useCallback(async () => {
    await commit(JSON.parse(JSON.stringify(initialSalonData)));
    const cancellation = await cancelAppointmentReminders(
      data.appointments.flatMap((appointment) => appointment.notificationIds || []),
    );
    return { notificationWarning: cancellation.warning };
  }, [commit, data.appointments]);

  const clearAppointmentsAndServices = useCallback(async () => {
    const notificationIds = data.appointments.flatMap((appointment) => appointment.notificationIds || []);
    const clients = data.clients.map((client) => ({
      ...client,
      photos: (client.photos || []).map((photo) => ({
        ...photo,
        serviceId: undefined,
        service: '',
      })),
    }));
    await commit({ ...data, clients, appointments: [], services: [] });
    const cancellation = await cancelAppointmentReminders(notificationIds);
    return { notificationWarning: cancellation.warning };
  }, [commit, data]);

  const value = useMemo(() => ({
    ...data, loading, error, addAppointment, updateAppointment, completeAppointment, reopenAppointment, deleteAppointment,
    enableAppointmentReminders, markAppointmentConfirmed, addClient, addClientPhoto, addClientPhotos, deleteClientPhoto,
    updateClientPhotoService, updateClientPhotoTitle, addClientService, updateClientService, deleteClientService,
    updateClient, updatePreferences, restoreDemoData, clearAppointmentsAndServices,
  }), [data, loading, error, addAppointment, updateAppointment, completeAppointment, reopenAppointment, deleteAppointment,
    enableAppointmentReminders, markAppointmentConfirmed, addClient, addClientPhoto, addClientPhotos, deleteClientPhoto,
    updateClientPhotoService, updateClientPhotoTitle, addClientService, updateClientService, deleteClientService,
    updateClient, updatePreferences, restoreDemoData, clearAppointmentsAndServices]);

  return <SalonContext.Provider value={value}>{children}</SalonContext.Provider>;
}

export function useSalon() {
  const context = useContext(SalonContext);
  if (!context) throw new Error('useSalon precisa ser usado dentro de SalonProvider.');
  return context;
}
