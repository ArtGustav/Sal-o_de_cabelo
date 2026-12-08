import { getGroqApiKey } from './groqKeyStore';
import { DEFAULT_GROQ_MODEL, isGroqModel } from '../data/groqModels';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 30_000;
const SECURE_STORE_TIMEOUT_MS = 5_000;

function withTimeout(promise, timeoutMs, message) {
  let timeoutId;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
    }),
  ]).finally(() => clearTimeout(timeoutId));
}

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

function normalizeResult(result) {
  if (!result || typeof result !== 'object') {
    throw new Error('A resposta da IA veio em um formato inválido.');
  }
  const reply = typeof result.reply === 'string' ? result.reply.trim() : '';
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
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    if (error instanceof SyntaxError) return normalizeResult({ reply: content });
    throw error;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.reply !== 'string') {
    throw new Error('A resposta da IA veio em um formato inesperado. Tente reformular a solicitação.');
  }
  return normalizeResult(parsed);
}

function buildSystemPrompt(context) {
  return [
    'Você é a IA Secretária de um salão de beleza brasileiro. Responda em português, de forma clara, amigável e objetiva.',
    'Use apenas os dados fornecidos para responder sobre clientes, horários, serviços e pagamentos. Se não houver informação, diga isso em vez de inventar.',
    'Responda também a perguntas naturais pertinentes ao salão e a perguntas de acompanhamento, mesmo que não usem literalmente os comandos sugeridos na tela. Interprete a intenção a partir do contexto e do histórico recente; não recuse nem exija uma frase específica.',
    'Para dúvidas gerais sobre rotina e organização de salão, responda de forma útil com conhecimento geral; diferencie claramente isso dos dados reais deste salão e não afirme que consultou informações que não estão no contexto.',
    'Se faltarem dados para responder completamente, diga o que conseguiu verificar e faça uma pergunta curta e específica. Só informe que não encontrou algo depois de consultar os dados disponíveis.',
    'Quando uma tabela ajudar (horários, serviços, valores ou comparativos), retorne-a em table com title, headers e rows; limite a 8 colunas e 30 linhas.',
    'Apresente datas e horários em português legível, nunca como texto ISO. Traduza status técnicos para português e converta booleanos em Sim/Não. Não mostre IDs internos (como appointment-..., client-... ou service-...), colunas de IDs, nem valores booleanos crus.',
    'Retorne somente um objeto JSON válido com este formato: {"reply":"resposta","table":{"title":"título","headers":["Coluna"],"rows":[["valor"]]},"action":null}. O campo table pode ser omitido quando não for útil.',
    'Só retorne uma ação quando a pessoa pedir explicitamente uma alteração e os dados forem suficientes. Se faltarem dados, pergunte em reply e retorne action:null. Tipos: CREATE_APPOINTMENT (clientId ou clientName, service, date ISO, notes), UPDATE_APPOINTMENT (appointmentId e campos service/date), DELETE_APPOINTMENT (appointmentId de agendamento não concluído), CREATE_SERVICE (clientId ou clientName, name, completedAt ISO, amount numérico opcional, amountPaid numérico opcional, paymentMethod), RECORD_PAYMENT (serviceId existente no contexto, amountPaid numérico, paymentMethod). Use apenas IDs existentes no contexto. As formas de pagamento válidas são Pix, Dinheiro, Crédito, Débito e A definir.',
    'Para cancelar, identifique claramente o agendamento e use DELETE_APPOINTMENT somente quando a pessoa pedir para cancelar/excluir. Não altere valores ou marque serviços como pagos sem pedido explícito. Para registrar serviços/pagamentos, confirme que cliente, serviço, data e valores vêm da solicitação ou dos dados fornecidos.',
    'A data/hora atual e o fuso do aparelho estão no contexto. Use-os para interpretar expressões relativas; não invente uma data quando houver ambiguidade.',
    `Dados atuais do salão (JSON): ${JSON.stringify(context)}`,
  ].join('\n');
}

async function sendToGroq(message, context, apiKey, model, history) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(context) },
    ...(Array.isArray(history) ? history : [])
      .filter((item) => (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
      .slice(-10)
      .map(({ role, content }) => ({ role, content })),
    { role: 'user', content: message },
  ];
  if (typeof AbortController !== 'function') {
    throw new Error('Este aparelho não oferece suporte a solicitações com timeout. Atualize o app para continuar.');
  }
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(GROQ_API_URL, {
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
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timeoutId);
    if (timedOut) throw new Error('A Groq demorou mais de 30 segundos para responder. Verifique a conexão e tente novamente.');
    throw new Error('Sem conexão com a Groq. Verifique a internet e tente novamente.');
  }

  try {
    if (response.status === 401 || response.status === 403) {
      throw new Error('A Groq recusou a chave. Confira a chave salva em Configurações.');
    }
    if (response.status === 429) {
      throw new Error('A Groq está temporariamente limitando solicitações. Aguarde um pouco e tente novamente.');
    }
    if (response.status === 400 || response.status === 404) {
      throw new Error(`A Groq recusou o modelo ou o formato da solicitação (erro ${response.status}). Confira o modelo em Configurações.`);
    }
    if (response.status === 413) {
      throw new Error('O contexto enviado à Groq ficou grande demais. Reduza o histórico e tente novamente.');
    }
    if (!response.ok) {
      throw new Error(`A Groq não conseguiu responder (erro ${response.status}). Tente novamente.`);
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      if (timedOut) throw new Error('A Groq demorou mais de 30 segundos para responder. Verifique a conexão e tente novamente.');
      throw new Error('A resposta da Groq veio em um formato inválido.');
    }
    const content = payload?.choices?.[0]?.message?.content;
    return parseModelReply(content);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function sendAssistantMessage(message, context, { model = DEFAULT_GROQ_MODEL, history = [] } = {}) {
  if (typeof message !== 'string' || !message.trim()) {
    throw new Error('Escreva uma solicitação antes de enviar.');
  }
  const selectedModel = isGroqModel(model) ? model : DEFAULT_GROQ_MODEL;
  let apiKey = null;
  let secureStoreError = null;
  try {
    apiKey = await withTimeout(
      getGroqApiKey(),
      SECURE_STORE_TIMEOUT_MS,
      'O armazenamento seguro demorou muito para responder. Tente novamente.',
    );
  } catch (error) {
    secureStoreError = error;
  }

  const normalizedApiKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (normalizedApiKey) return sendToGroq(message.trim(), context, normalizedApiKey, selectedModel, history);
  if (secureStoreError) throw secureStoreError;
  throw new Error('Configure sua GROQ_API_KEY em Configurações para conversar com a IA Secretária.');
}
