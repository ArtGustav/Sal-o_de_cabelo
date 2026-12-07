export const GROQ_MODELS = [
  { id: 'openai/gpt-oss-120b', label: 'GPT OSS 120B' },
  { id: 'openai/gpt-oss-20b', label: 'GPT OSS 20B' },
  { id: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B' },
];

export const DEFAULT_GROQ_MODEL = GROQ_MODELS[0].id;

export function isGroqModel(value) {
  return GROQ_MODELS.some((model) => model.id === value);
}
