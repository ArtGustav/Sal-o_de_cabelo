import { getGroqApiKey } from './groqKeyStore';
import { DEFAULT_GROQ_MODEL, isGroqModel } from '../data/groqModels';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

function normalizeTable(value) {
  if (!value || typeof value !== 'object') return undefined;
  const headers = Array.isArray(value.headers)
    ? value.headers.filter((item) => typeof item === 'string' || typeof item === 'number').map(String).slice(0, 8)
    : [];
  if (headers.length === 0 || !Array.isArray(value.rows)) return undefined;
  const rows = value.rows
    .filter((row) => Array.isArray(row))
    .slice(0, 30)
    .map((row) => headers.map((_, index) => {
      const cell = row[index];
      return typeof cell === 'string' || typeof cell === 'number' ? String(cell) : '';
    }));
  return {
    title: typeof value.title === 'string' ? value.title.slice(0, 120) : '',
    headers,
    rows,
  };
}

function normalizeResult(result, fallbackText = '') {
  if (!result || typeof result !== 'object') {
    throw new Error('A resposta da IA veio em um formato inválido.');
  }
  const reply = typeof result.reply === 'string' ? result.reply.trim() : fallbackText.trim();
  if (!reply) throw new Error('A resposta da IA não contém uma mensagem válida.');
  return {
    reply,
    action: result.action && typeof result.action === 'object' && !Array.isArray(result.action) ? result.action : null,
    table: normalizeTable(result.table),
  };
}

function parseModelReply(content) {
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('A Groq retornou uma resposta vazia.');
  }
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return normalizeResult(JSON.parse(cleaned), content);
  } catch (error) {
    if (error instanceof SyntaxError) return normalizeResult({ reply: content });
    throw error;
  }
}

function buildSystemPrompt(context) {
  return [
    'Você é a IA Secretária de um salão de beleza brasileiro. Responda em português, de forma clara, amigável e objetiva.',
    'Use apenas os dados fornecidos para responder sobre clientes, horários, serviços e pagamentos. Se não houver informação, diga isso em vez de inventar.',
    'Considere o histórico recente da conversa para responder perguntas de acompanhamento. Faça perguntas curtas quando faltarem dados necessários.',
    'Quando uma tabela ajudar (horários, serviços, valores ou comparativos), retorne-a em table com title, headers e rows; limite a 8 colunas e 30 linhas.',
    'Retorne somente um objeto JSON válido com este formato: {"reply":"resposta","table":{"title":"título","headers":["Coluna"],"rows":[["valor"]]},"action":null}. O campo table pode ser omitido quando não for útil.',
    'Só retorne uma ação quando a pessoa pedir explicitamente uma alteração e os dados forem suficientes. Tipos aceitos: CREATE_APPOINTMENT (clientId, clientName, service, date ISO, notes), UPDATE_APPOINTMENT (appointmentId e campos service/date/status), DELETE_APPOINTMENT (appointmentId).',
    'Para cancelar ou excluir, identifique claramente o agendamento. Não crie ações para perguntas ou hipóteses.',
    `Dados atuais do salão (JSON): ${JSON.stringify(context)}`,
  ].join('\n');
}

async function postJson(url, options, connectionMessage) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(connectionMessage);
  }
}

async function sendToGroq(message, context, apiKey, model, history) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(context) },
    ...history
      .filter((item) => (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
      .slice(-10)
      .map(({ role, content }) => ({ role, content })),
    { role: 'user', content: message },
  ];
  const response = await postJson(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages,
    }),
  }, 'Sem conexão com a Groq. Verifique a internet e tente novamente.');

  if (response.status === 401 || response.status === 403) {
    throw new Error('A Groq recusou a chave. Confira a GROQ_API_KEY em Configurações.');
  }
  if (response.status === 429) {
    throw new Error('A Groq está temporariamente limitando solicitações. Aguarde um pouco e tente novamente.');
  }
  if (!response.ok) {
    throw new Error(`A Groq não conseguiu responder (erro ${response.status}). Tente novamente.`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('A resposta da Groq veio em um formato inválido.');
  }
  const content = payload?.choices?.[0]?.message?.content;
  return parseModelReply(content);
}

export async function sendAssistantMessage(message, context, { model = DEFAULT_GROQ_MODEL, history = [] } = {}) {
  const selectedModel = isGroqModel(model) ? model : DEFAULT_GROQ_MODEL;
  let apiKey = null;
  let secureStoreError = null;
  try {
    apiKey = await getGroqApiKey();
  } catch (error) {
    secureStoreError = error;
  }

  if (apiKey) return sendToGroq(message, context, apiKey, selectedModel, history);
  if (secureStoreError) throw secureStoreError;
  throw new Error('Configure sua GROQ_API_KEY em Configurações para conversar com a IA Secretária.');
}
