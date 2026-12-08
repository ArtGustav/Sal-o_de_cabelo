import * as FileSystem from 'expo-file-system/legacy';
import { extractText, getDocumentProxy } from 'unpdf';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 25;
export const MAX_ATTACHMENT_TEXT_CHARS = 16_000;

const textExtensions = new Set(['.txt', '.csv', '.tsv', '.json', '.md', '.xml', '.log']);
const textMimeTypes = new Set(['application/json', 'application/xml']);

function getExtension(name) {
  const index = name.lastIndexOf('.');
  return index < 0 ? '' : name.slice(index).toLowerCase();
}

function decodeBase64(value) {
  if (typeof globalThis.atob !== 'function') {
    throw new Error('Este aparelho não oferece suporte à leitura local de PDFs.');
  }
  const binary = globalThis.atob(value.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function limitText(value) {
  const text = value.replace(/\u0000/g, '').replace(/\r\n?/g, '\n').trim();
  if (text.length <= MAX_ATTACHMENT_TEXT_CHARS) {
    return { text, truncated: false };
  }
  return {
    text: `${text.slice(0, MAX_ATTACHMENT_TEXT_CHARS)}\n\n[Conteúdo truncado para caber no limite de leitura.]`,
    truncated: true,
  };
}

async function readPdf(uri) {
  const encoded = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (!encoded.trim()) throw new Error('O PDF está vazio ou não pôde ser lido.');

  const pdfData = decodeBase64(encoded);
  let document;
  try {
    document = await getDocumentProxy(pdfData, {
      verbosity: 0,
      maxImageSize: 4_000_000,
      isEvalSupported: false,
      isOffscreenCanvasSupported: false,
      isImageDecoderSupported: false,
    });
    const pageCount = Number(document.numPages) || 0;
    if (pageCount < 1) throw new Error('O PDF não contém páginas legíveis.');

    const pages = Array.from({ length: Math.min(pageCount, MAX_PDF_PAGES) }, (_, index) => index + 1);
    const result = await extractText(document, { mergePages: true, pages });
    const extracted = typeof result.text === 'string' ? result.text : '';
    const limited = limitText(extracted);
    if (!limited.text) {
      throw new Error('Este PDF não tem texto extraível e pode ser escaneado ou conter apenas imagens. Faça OCR ou anexe um arquivo de texto.');
    }

    return {
      text: limited.text,
      pageCount,
      truncated: limited.truncated || pageCount > MAX_PDF_PAGES,
    };
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('PDF não')
      || error.message.includes('PDF está')
      || error.message.includes('Este PDF não tem')
    )) {
      throw error;
    }
    throw new Error('Não foi possível extrair texto deste PDF. Ele pode estar protegido, inválido ou conter apenas imagens.');
  } finally {
    if (document?.loadingTask) await document.loadingTask.destroy();
  }
}

export async function readAssistantAttachment(asset) {
  if (!asset || typeof asset.uri !== 'string' || !asset.uri) {
    throw new Error('Não foi possível acessar o arquivo selecionado.');
  }

  const name = typeof asset.name === 'string' && asset.name.trim() ? asset.name.trim() : 'Arquivo anexado';
  const extension = getExtension(name);
  const mimeType = typeof asset.mimeType === 'string' ? asset.mimeType.toLowerCase() : '';
  const isPdf = extension === '.pdf' || mimeType === 'application/pdf';
  const isText = textExtensions.has(extension) || mimeType.startsWith('text/') || textMimeTypes.has(mimeType);

  if (!isPdf && !isText) {
    throw new Error('Formato não suportado. Escolha um PDF, TXT, CSV, TSV, JSON, Markdown, XML ou LOG.');
  }

  const info = await FileSystem.getInfoAsync(asset.uri, { size: true });
  if (!info.exists) throw new Error('Não foi possível encontrar o arquivo selecionado.');
  const fileSize = typeof asset.size === 'number' ? asset.size : info.size;
  if (typeof fileSize === 'number' && fileSize > MAX_ATTACHMENT_BYTES) {
    throw new Error('O arquivo excede o limite de 5 MB. Selecione um arquivo menor.');
  }

  if (isPdf) return { ...await readPdf(asset.uri), name };

  const content = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const limited = limitText(content);
  if (!limited.text) throw new Error('O arquivo não contém texto legível.');
  return { ...limited, name };
}
