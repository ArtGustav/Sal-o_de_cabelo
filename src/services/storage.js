import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { initialSalonData } from '../data/mockData';
import { normalizeClientPhotos } from './clientPhotos';

const STORAGE_KEY = '@salao-ia:salon-data:v1';

async function normalizeStoredPhotos(photos, clientId) {
  const normalized = normalizeClientPhotos(photos, clientId);
  const available = [];

  for (const photo of normalized) {
    if (/^file:\/\//i.test(photo.image)) {
      const file = await FileSystem.getInfoAsync(photo.image);
      if (!file.exists || file.isDirectory) continue;
    }
    available.push(photo);
  }

  return available;
}

export async function loadSalonData() {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (!stored) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(initialSalonData));
    return initialSalonData;
  }

  const parsed = JSON.parse(stored);
  if (!parsed || !Array.isArray(parsed.clients) || !Array.isArray(parsed.appointments) || !Array.isArray(parsed.services)) {
    throw new Error('Os dados salvos estão em um formato inválido.');
  }
  const savedPreferences = parsed.preferences && typeof parsed.preferences === 'object' && !Array.isArray(parsed.preferences)
    ? parsed.preferences
    : {};
  let needsCleanup = false;
  const clients = [];

  for (const client of parsed.clients) {
    if (!client || typeof client !== 'object' || Array.isArray(client)) {
      needsCleanup = true;
      continue;
    }
    const originalPhotos = Array.isArray(client.photos) ? client.photos : [];
    const photos = await normalizeStoredPhotos(client.photos, client.id);
    if (!Array.isArray(client.photos)
      || photos.length !== originalPhotos.length
      || photos.some((photo, index) => photo !== originalPhotos[index])) {
      needsCleanup = true;
    }
    clients.push({ ...client, photos });
  }

  const normalizedData = {
    ...parsed,
    clients,
    preferences: {
      salonName: typeof savedPreferences.salonName === 'string' ? savedPreferences.salonName : initialSalonData.preferences.salonName,
      showClientPhone: typeof savedPreferences.showClientPhone === 'boolean' ? savedPreferences.showClientPhone : initialSalonData.preferences.showClientPhone,
      aiEndpoint: typeof savedPreferences.aiEndpoint === 'string' ? savedPreferences.aiEndpoint : initialSalonData.preferences.aiEndpoint,
      fontSize: ['standard', 'large', 'extraLarge'].includes(savedPreferences.fontSize) ? savedPreferences.fontSize : initialSalonData.preferences.fontSize,
      highContrast: typeof savedPreferences.highContrast === 'boolean' ? savedPreferences.highContrast : initialSalonData.preferences.highContrast,
      largeTargets: typeof savedPreferences.largeTargets === 'boolean' ? savedPreferences.largeTargets : initialSalonData.preferences.largeTargets,
      theme: ['light', 'soft', 'dark'].includes(savedPreferences.theme) ? savedPreferences.theme : initialSalonData.preferences.theme,
    },
  };
  if (needsCleanup) await saveSalonData(normalizedData);
  return normalizedData;
}

export async function saveSalonData(data) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
