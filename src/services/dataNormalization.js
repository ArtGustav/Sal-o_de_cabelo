import { initialSalonData } from '../data/mockData';
import { DEFAULT_GROQ_MODEL, isGroqModel } from '../data/groqModels';
import { normalizeClientPhotos } from './clientPhotos';
import { toCurrencyNumber } from './currency';

function normalizeText(value) {
  return String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pt-BR');
}

function normalizePaymentMethod(value) {
  const normalized = normalizeText(value);
  if (normalized === 'pix') return 'Pix';
  if (normalized === 'dinheiro' || normalized === 'cash') return 'Dinheiro';
  if (['credito', 'cartao credito', 'cartao de credito', 'credit card'].includes(normalized)) return 'Crédito';
  if (['debito', 'cartao debito', 'cartao de debito', 'debit card'].includes(normalized)) return 'Débito';
  return 'A definir';
}

function hasConfirmedPaymentMethod(value) {
  return typeof value === 'string'
    && Boolean(value.trim())
    && normalizeText(value) !== 'a definir';
}

function uniqueId(value, used, fallback) {
  const base = typeof value === 'string' && value.trim() ? value.trim() : fallback;
  let id = base;
  let suffix = 1;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

function safeDate(value, fallback = new Date().toISOString()) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : fallback;
}

function safeNumber(value, { integer = false } = {}) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || (integer && (!Number.isInteger(parsed) || parsed === 0))) return null;
  return parsed;
}

function serviceDetailsFrom(record = {}) {
  return {
    amount: toCurrencyNumber(record.amount),
    amountPaid: toCurrencyNumber(record.amountPaid),
    durationMinutes: safeNumber(record.durationMinutes, { integer: true }),
    paymentMethod: typeof record.paymentMethod === 'string' && record.paymentMethod.trim()
      ? normalizePaymentMethod(record.paymentMethod)
      : '',
    notes: typeof record.notes === 'string' ? record.notes : '',
  };
}

function mergeDetails(primary, fallback) {
  const first = serviceDetailsFrom(primary);
  const second = serviceDetailsFrom(fallback);
  return {
    amount: first.amount ?? second.amount,
    amountPaid: first.amountPaid ?? second.amountPaid,
    durationMinutes: first.durationMinutes ?? second.durationMinutes,
    paymentMethod: first.paymentMethod || second.paymentMethod,
    notes: first.notes || second.notes,
  };
}

function createClient(name, id, source = {}) {
  return {
    ...source,
    id,
    name: typeof name === 'string' && name.trim() ? name.trim() : 'Cliente migrada',
    phone: typeof source.phone === 'string' ? source.phone : '',
    email: typeof source.email === 'string' ? source.email : '',
    notes: typeof source.notes === 'string' ? source.notes : '',
    birthday: typeof source.birthday === 'string' ? source.birthday : '',
    avatar: typeof source.avatar === 'string' ? source.avatar : '',
    photos: Array.isArray(source.photos) ? source.photos : [],
  };
}

function statusValue(value) {
  const normalized = normalizeText(value);
  if (normalized === 'concluido' || normalized === 'completed') return 'completed';
  if (normalized === 'agendado' || normalized === 'scheduled') return 'scheduled';
  return typeof value === 'string' && value.trim() ? value : 'scheduled';
}

function photoServiceId(photoId, usedServiceIds) {
  return uniqueId(`service-photo-${photoId}`, usedServiceIds, 'service-photo');
}

export function normalizeSalonData(input) {
  const rawClients = Array.isArray(input?.clients) ? input.clients : [];
  const rawAppointments = Array.isArray(input?.appointments) ? input.appointments : [];
  const rawServices = Array.isArray(input?.services) ? input.services : [];
  const clients = [];
  const clientIds = new Set();
  const clientIdMap = new Map();
  const duplicateClientIds = new Set();
  const clientIdByName = new Map();
  const clientIdByLegacyKey = new Map();

  rawClients.forEach((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const originalId = value.id == null ? '' : String(value.id);
    const id = uniqueId(originalId, clientIds, `client-migrated-${index + 1}`);
    const client = createClient(value.name, id, value);
    clients.push(client);
    if (originalId && !clientIdMap.has(originalId)) clientIdMap.set(originalId, id);
    else if (originalId) duplicateClientIds.add(originalId);
    const nameKey = normalizeText(client.name);
    if (nameKey && !clientIdByName.has(nameKey)) clientIdByName.set(nameKey, id);
  });

  const ensureClient = (rawId, rawName, legacyKey) => {
    const idKey = rawId == null ? '' : String(rawId);
    const mappedId = clientIdMap.get(idKey);
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const nameKey = normalizeText(name);
    if (mappedId) {
      const mappedClient = clients.find((client) => client.id === mappedId);
      if (duplicateClientIds.has(idKey) && nameKey && normalizeText(mappedClient?.name) !== nameKey) {
        const matchingClientId = clientIdByName.get(nameKey);
        if (matchingClientId) return clients.find((client) => client.id === matchingClientId);
      }
      return mappedClient;
    }

    const nameId = nameKey ? clientIdByName.get(nameKey) : null;
    if (nameId) return clients.find((client) => client.id === nameId);

    const key = idKey ? `id:${idKey}` : `record:${legacyKey}`;
    const existingId = clientIdByLegacyKey.get(key);
    if (existingId) return clients.find((client) => client.id === existingId);

    const slug = normalizeText(name || legacyKey || 'sem-identificacao')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'sem-identificacao';
    const id = uniqueId(`client-migrated-${slug}`, clientIds, 'client-migrated');
    const client = createClient(name || `Cliente migrada ${clients.length + 1}`, id);
    clients.push(client);
    clientIdByLegacyKey.set(key, id);
    if (nameKey) clientIdByName.set(nameKey, id);
    if (idKey) clientIdMap.set(idKey, id);
    return client;
  };

  const usedAppointmentIds = new Set();
  const appointmentIdMap = new Map();
  const appointments = rawAppointments
    .filter((appointment) => appointment && typeof appointment === 'object' && !Array.isArray(appointment))
    .map((appointment, index) => {
      const originalId = appointment.id == null ? '' : String(appointment.id);
      const id = uniqueId(originalId, usedAppointmentIds, `appointment-migrated-${index + 1}`);
      if (originalId && !appointmentIdMap.has(originalId)) appointmentIdMap.set(originalId, id);
      const client = ensureClient(appointment.clientId, appointment.clientName, `appointment-${id}`);
      const serviceDetails = appointment.serviceDetails && typeof appointment.serviceDetails === 'object'
        ? serviceDetailsFrom(appointment.serviceDetails)
        : undefined;
      return {
        ...appointment,
        id,
        clientId: client.id,
        clientName: client.name,
        service: typeof appointment.service === 'string' ? appointment.service.trim() : '',
        date: safeDate(appointment.date),
        status: statusValue(appointment.status),
        notes: typeof appointment.notes === 'string' ? appointment.notes : '',
        amount: toCurrencyNumber(appointment.amount) ?? serviceDetails?.amount ?? null,
        paymentMethod: normalizePaymentMethod(appointment.paymentMethod || serviceDetails?.paymentMethod),
        serviceDetails,
      };
    });

  const appointmentsById = new Map(appointments.map((appointment) => [appointment.id, appointment]));
  const usedServiceIds = new Set();
  const linkedServices = new Map();
  const standaloneServices = [];

  rawServices.forEach((rawService, index) => {
    if (!rawService || typeof rawService !== 'object' || Array.isArray(rawService)) return;
    const originalAppointmentId = rawService.appointmentId == null ? '' : String(rawService.appointmentId);
    const appointmentId = appointmentIdMap.get(originalAppointmentId) || originalAppointmentId;
    const appointment = appointmentsById.get(appointmentId);
    const id = uniqueId(
      rawService.id,
      usedServiceIds,
      appointment ? `service-${appointment.id}` : `service-migrated-${index + 1}`,
    );
    const client = appointment
      ? clients.find((item) => item.id === appointment.clientId)
      : ensureClient(rawService.clientId, rawService.clientName, `service-${rawService.id || index + 1}`);
    const details = serviceDetailsFrom(rawService);
    if (
      details.amountPaid === null
      && details.amount !== null
      && hasConfirmedPaymentMethod(details.paymentMethod)
      && (!appointment || appointment.status === 'completed')
    ) {
      details.amountPaid = details.amount;
    }
    const service = {
      ...rawService,
      ...details,
      id,
      clientId: client.id,
      clientName: client.name,
      name: typeof rawService.name === 'string' && rawService.name.trim()
        ? rawService.name.trim()
        : appointment?.service || 'Serviço',
      completedAt: safeDate(rawService.completedAt, appointment?.date),
      status: 'completed',
      ...(appointment ? { appointmentId: appointment.id } : {}),
    };

    if (!appointment) {
      delete service.appointmentId;
      standaloneServices.push(service);
      return;
    }

    const appointmentDetails = appointment.serviceDetails || {};
    if (appointment.status !== 'completed') {
      appointment.serviceDetails = mergeDetails(appointmentDetails, service);
      appointment.amount = appointment.serviceDetails.amount ?? appointment.amount ?? null;
      appointment.paymentMethod = appointment.serviceDetails.paymentMethod || appointment.paymentMethod || 'A definir';
      delete appointment.serviceId;
      return;
    }

    const existing = linkedServices.get(appointment.id);
    linkedServices.set(appointment.id, existing
      ? { ...existing, ...mergeDetails(existing, service) }
      : service);
  });

  const services = [...standaloneServices];
  for (const appointment of appointments) {
    if (appointment.status !== 'completed') {
      delete appointment.serviceId;
      continue;
    }
    const existing = linkedServices.get(appointment.id);
    const details = mergeDetails(existing, appointment.serviceDetails);
    details.amount = details.amount ?? appointment.amount ?? null;
    details.paymentMethod = details.paymentMethod || appointment.paymentMethod || 'A definir';
    if (details.amountPaid === null && details.amount !== null && hasConfirmedPaymentMethod(details.paymentMethod)) {
      details.amountPaid = details.amount;
    }
    const service = {
      ...existing,
      ...details,
      id: existing?.id || uniqueId(`service-${appointment.id}`, usedServiceIds, 'service'),
      appointmentId: appointment.id,
      clientId: appointment.clientId,
      clientName: appointment.clientName,
      name: appointment.service || existing?.name || 'Serviço',
      completedAt: safeDate(existing?.completedAt, appointment.date),
      status: 'completed',
    };
    if (!existing) usedServiceIds.add(service.id);
    services.push(service);
    appointment.serviceId = service.id;
    appointment.serviceDetails = details;
    appointment.amount = details.amount;
    appointment.paymentMethod = details.paymentMethod;
  }

  const servicesById = new Map(services.map((service) => [service.id, service]));
  const servicesByClient = new Map();
  for (const service of services) {
    servicesByClient.set(service.clientId, [
      ...(servicesByClient.get(service.clientId) || []),
      service,
    ]);
  }

  for (const client of clients) {
    const sourcePhotos = normalizeClientPhotos(client.photos, client.id);
    client.photos = sourcePhotos.map((photo) => {
      const clientServices = servicesByClient.get(client.id) || [];
      let linkedService = servicesById.get(photo.serviceId);
      if (!linkedService || linkedService.clientId !== client.id) linkedService = null;

      const label = typeof photo.service === 'string' ? photo.service.trim() : '';
      const labelKey = normalizeText(label);
      if (!linkedService && labelKey && !['sessao', 'resultado da sessao'].includes(labelKey)) {
        const photoDate = Date.parse(photo.date);
        const matching = clientServices
          .filter((service) => normalizeText(service.name) === labelKey)
          .map((service) => ({
            service,
            distance: Math.abs(Date.parse(service.completedAt) - photoDate),
          }))
          .filter((item) => Number.isFinite(item.distance) && item.distance <= 3 * 24 * 60 * 60 * 1000)
          .sort((a, b) => a.distance - b.distance)[0];
        linkedService = matching?.service || null;
      }

      if (!linkedService && labelKey && !['sessao', 'resultado da sessao'].includes(labelKey)) {
        const sourceRecord = clientServices.find((service) => service.sourcePhotoId === photo.id);
        linkedService = sourceRecord || {
          id: photoServiceId(photo.id, usedServiceIds),
          clientId: client.id,
          clientName: client.name,
          name: label,
          completedAt: safeDate(photo.date),
          status: 'completed',
          amount: null,
          amountPaid: null,
          durationMinutes: null,
          paymentMethod: '',
          notes: '',
          sourcePhotoId: photo.id,
        };
        if (!sourceRecord) {
          services.push(linkedService);
          servicesById.set(linkedService.id, linkedService);
          clientServices.push(linkedService);
        }
      }

      if (!linkedService) {
        const { serviceId, ...unlinkedPhoto } = photo;
        return {
          ...unlinkedPhoto,
          clientId: client.id,
          service: ['sessao', 'resultado da sessao'].includes(labelKey) ? '' : label,
        };
      }

      return {
        ...photo,
        clientId: client.id,
        serviceId: linkedService.id,
        service: linkedService.name,
        date: linkedService.sourcePhotoId === photo.id ? linkedService.completedAt : photo.date,
      };
    });
  }

  services.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const savedPreferences = input?.preferences && typeof input.preferences === 'object' && !Array.isArray(input.preferences)
    ? input.preferences
    : {};
  const preferences = { ...savedPreferences };
  delete preferences.aiEndpoint;
  const aiModel = isGroqModel(preferences.aiModel) ? preferences.aiModel : DEFAULT_GROQ_MODEL;

  return {
    ...initialSalonData,
    ...(input && typeof input === 'object' ? input : {}),
    clients,
    appointments,
    services,
    preferences: {
      ...initialSalonData.preferences,
      ...preferences,
      aiModel,
    },
  };
}
