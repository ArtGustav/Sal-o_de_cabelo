import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { initialSalonData } from '../data/mockData';
import { normalizeClientPhotos } from './clientPhotos';
import { loadSalonData, saveSalonData } from './storage';

const SalonContext = createContext(null);

export function SalonProvider({ children }) {
  const [data, setData] = useState({ clients: [], appointments: [], services: [], preferences: initialSalonData.preferences });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadSalonData()
      .then((loaded) => {
        if (active) setData(loaded);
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
    try {
      await saveSalonData(nextData);
      setData(nextData);
      setError('');
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar as alterações.');
      throw saveError;
    }
  }, []);

  const updateAppointment = useCallback(async (id, changes) => {
    const appointment = data.appointments.find((item) => item.id === id);
    if (!appointment) throw new Error('Agendamento não encontrado.');
    const updatedAppointment = { ...appointment, ...changes };
    const existingService = data.services.find((item) => item.appointmentId === id);
    const services = updatedAppointment.status === 'completed'
      ? [...data.services.filter((item) => item.appointmentId !== id), {
        ...existingService,
        id: existingService?.id || `service-${id}`,
        appointmentId: id,
        clientId: updatedAppointment.clientId,
        clientName: updatedAppointment.clientName,
        name: updatedAppointment.service,
        completedAt: existingService?.completedAt || new Date().toISOString(),
      }]
      : data.services.filter((item) => item.appointmentId !== id);
    await commit({
      ...data,
      appointments: data.appointments.map((item) => item.id === id ? updatedAppointment : item),
      services,
    });
  }, [commit, data]);

  const addAppointment = useCallback(async (appointment) => {
    await commit({ ...data, appointments: [...data.appointments, appointment] });
  }, [commit, data]);

  const deleteAppointment = useCallback(async (id) => {
    await commit({
      ...data,
      appointments: data.appointments.filter((item) => item.id !== id),
      services: data.services.filter((item) => item.appointmentId !== id),
    });
  }, [commit, data]);

  const addClient = useCallback(async (details) => {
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
    const duplicate = data.clients.some((client) => (
      normalizeText(client.name) === normalizedName
      || (normalizedPhone && String(client.phone || '').replace(/\D/g, '') === normalizedPhone)
      || (normalizedEmail && normalizeText(client.email) === normalizedEmail)
    ));

    if (duplicate) {
      throw new Error('Já existe uma cliente com esse nome, telefone ou e-mail. Confira os cadastros antes de continuar.');
    }

    let id = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    while (data.clients.some((client) => client.id === id)) {
      id = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    const client = {
      id,
      name,
      phone,
      email,
      notes: typeof details.notes === 'string' ? details.notes.trim() : '',
      avatar: '',
      photos: [],
    };

    await commit({ ...data, clients: [...data.clients, client] });
  }, [commit, data]);

  const addClientPhoto = useCallback(async (clientId, photo) => {
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para salvar a foto.');
    const newPhotos = normalizeClientPhotos([photo], clientId);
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

  const deleteClientPhoto = useCallback(async (clientId, photoId) => {
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para excluir a foto.');
    const photos = normalizeClientPhotos(client.photos, clientId);
    if (!photos.some((photo) => photo.id === photoId)) {
      throw new Error('Foto não encontrada no histórico da cliente.');
    }

    await commit({
      ...data,
      clients: data.clients.map((item) => item.id === clientId
        ? { ...item, photos: photos.filter((photo) => photo.id !== photoId) }
        : item),
    });
  }, [commit, data]);

  const updateClientPhotoService = useCallback(async (clientId, photoId, service) => {
    const serviceName = typeof service === 'string' ? service.trim() : '';
    if (!serviceName) throw new Error('Informe o serviço associado à foto.');
    const client = data.clients.find((item) => item.id === clientId);
    if (!client) throw new Error('Cliente não encontrada para editar a foto.');
    const photos = normalizeClientPhotos(client.photos, clientId);
    if (!photos.some((photo) => photo.id === photoId)) {
      throw new Error('Foto não encontrada no histórico da cliente.');
    }

    await commit({
      ...data,
      clients: data.clients.map((item) => item.id === clientId
        ? {
          ...item,
          photos: photos.map((photo) => photo.id === photoId
            ? { ...photo, service: serviceName }
            : photo),
        }
        : item),
    });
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
  }, [commit]);

  const value = useMemo(() => ({
    ...data, loading, error, addAppointment, updateAppointment, deleteAppointment, addClient, addClientPhoto, deleteClientPhoto,
    updateClientPhotoService, updateClient, updatePreferences, restoreDemoData,
  }), [data, loading, error, addAppointment, updateAppointment, deleteAppointment, addClient, addClientPhoto, deleteClientPhoto, updateClientPhotoService, updateClient, updatePreferences, restoreDemoData]);

  return <SalonContext.Provider value={value}>{children}</SalonContext.Provider>;
}

export function useSalon() {
  const context = useContext(SalonContext);
  if (!context) throw new Error('useSalon precisa ser usado dentro de SalonProvider.');
  return context;
}
