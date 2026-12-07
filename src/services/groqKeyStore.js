import * as SecureStore from 'expo-secure-store';

const GROQ_KEY_STORAGE_NAME = 'salao-groq-api-key';

async function ensureSecureStoreAvailable() {
  const available = await SecureStore.isAvailableAsync();
  if (!available) {
    throw new Error('O armazenamento seguro de chaves não está disponível neste ambiente. Use o app Android ou iOS.');
  }
}

export async function getGroqApiKey() {
  try {
    await ensureSecureStoreAvailable();
    return await SecureStore.getItemAsync(GROQ_KEY_STORAGE_NAME);
  } catch (error) {
    if (error instanceof Error && error.message.includes('não está disponível')) throw error;
    throw new Error('Não foi possível acessar a chave Groq armazenada com segurança.');
  }
}

export async function saveGroqApiKey(value) {
  const apiKey = typeof value === 'string' ? value.trim() : '';
  if (!apiKey) throw new Error('Informe uma chave de API Groq válida.');
  try {
    await ensureSecureStoreAvailable();
    await SecureStore.setItemAsync(GROQ_KEY_STORAGE_NAME, apiKey);
  } catch (error) {
    if (error instanceof Error && error.message.includes('não está disponível')) throw error;
    throw new Error('Não foi possível salvar a chave Groq no armazenamento seguro do aparelho.');
  }
}

export async function deleteGroqApiKey() {
  try {
    await ensureSecureStoreAvailable();
    await SecureStore.deleteItemAsync(GROQ_KEY_STORAGE_NAME);
  } catch (error) {
    if (error instanceof Error && error.message.includes('não está disponível')) throw error;
    throw new Error('Não foi possível remover a chave Groq armazenada.');
  }
}
