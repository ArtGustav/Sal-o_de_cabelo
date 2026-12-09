import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { initialSalonData } from '../data/mockData';
import { DEFAULT_GROQ_MODEL } from '../data/groqModels';
import { normalizeClientPhotos } from './clientPhotos';
import { normalizeSalonData } from './dataNormalization';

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
    const initialData = normalizeSalonData(initialSalonData);
    await saveSalonData(initialData);
    return initialData;
  }

  const parsed = JSON.parse(stored);
  if (!parsed || !Array.isArray(parsed.clients) || !Array.isArray(parsed.appointments) || !Array.isArray(parsed.services)) {
    throw new Error('Os dados salvos estão em um formato inválido.');
  }
  const savedPreferences = parsed.preferences && typeof parsed.preferences === 'object' && !Array.isArray(parsed.preferences)
    ? parsed.preferences
    : {};
  const clients = [];

  for (const client of parsed.clients) {
    if (!client || typeof client !== 'object' || Array.isArray(client)) {
      continue;
    }
    const photos = await normalizeStoredPhotos(client.photos, client.id || 'client-migrated');
    const avatar = typeof client.avatar === 'string' ? client.avatar : '';
    const birthday = typeof client.birthday === 'string' ? client.birthday : '';
    clients.push({ ...client, avatar, birthday, photos });
  }

  const normalizedData = normalizeSalonData({
    ...parsed,
    clients,
    preferences: {
      salonName: typeof savedPreferences.salonName === 'string' ? savedPreferences.salonName : initialSalonData.preferences.salonName,
      showClientPhone: typeof savedPreferences.showClientPhone === 'boolean' ? savedPreferences.showClientPhone : initialSalonData.preferences.showClientPhone,
      aiModel: typeof savedPreferences.aiModel === 'string' ? savedPreferences.aiModel : DEFAULT_GROQ_MODEL,
      fontSize: ['standard', 'large', 'extraLarge'].includes(savedPreferences.fontSize) ? savedPreferences.fontSize : initialSalonData.preferences.fontSize,
      highContrast: typeof savedPreferences.highContrast === 'boolean' ? savedPreferences.highContrast : initialSalonData.preferences.highContrast,
      largeTargets: typeof savedPreferences.largeTargets === 'boolean' ? savedPreferences.largeTargets : initialSalonData.preferences.largeTargets,
      theme: ['system', 'light', 'soft', 'rose', 'lavender', 'mint', 'ocean', 'sand', 'dark', 'graphite', 'gold'].includes(savedPreferences.theme)
        ? savedPreferences.theme
        : initialSalonData.preferences.theme,
    },
  });
  if (JSON.stringify(normalizedData) !== JSON.stringify(parsed)) await saveSalonData(normalizedData);
  return normalizedData;
}

export async function saveSalonData(data) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
