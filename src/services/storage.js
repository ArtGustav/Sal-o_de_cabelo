import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialSalonData } from '../data/mockData';

const STORAGE_KEY = '@salao-ia:salon-data:v1';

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
  return {
    ...parsed,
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
}

export async function saveSalonData(data) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
