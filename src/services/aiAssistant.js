const DEFAULT_API_URL = process.env.EXPO_PUBLIC_AI_API_URL;

export async function sendAssistantMessage(message, context, endpoint = DEFAULT_API_URL) {
  const apiUrl = endpoint?.trim();
  if (!apiUrl) {
    throw new Error('Configure o endpoint da IA em Configurações para conectar a IA Secretária.');
  }

  let response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, context }),
    });
  } catch {
    throw new Error('Sem conexão com a IA. Verifique a internet e tente novamente.');
  }

  if (!response.ok) {
    throw new Error(`A IA não respondeu como esperado (erro ${response.status}).`);
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('A resposta da IA veio em um formato inválido.');
  }

  if (!result || typeof result.reply !== 'string') {
    throw new Error('A resposta da IA não contém uma mensagem válida.');
  }
  return result;
}
