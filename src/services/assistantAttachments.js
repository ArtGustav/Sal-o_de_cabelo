import * as FileSystem from 'expo-file-system/legacy';
import { inflate } from 'pako';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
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

  let pdfText = '';
  try {
    const latin1 = Array.from(pdfData, (byte) => String.fromCharCode(byte)).join('');
    const streamPattern = /stream(?:\r\n|\n|\r)([\s\S]*?)(?:\r\n|\n|\r)endstream/g;
    const streams = [];
    let match;
    while ((match = streamPattern.exec(latin1)) !== null) {
      streams.push({
        data: match[1],
        start: match.index,
      });
    }

    for (const stream of streams) {
      const dictionary = latin1.slice(Math.max(0, stream.start - 500), stream.start);
      let content = stream.data;
      if (/\/Filter\s*\/FlateDecode|\/Filter\s*\[\s*\/FlateDecode/.test(dictionary)) {
        try {
          const rawBytes = Uint8Array.from(Array.from(stream.data, (char) => char.charCodeAt(0)));
          const inflated = inflate(rawBytes);
          let decoded = '';
          const chunkSize = 8192;
          for (let index = 0; index < inflated.length; index += chunkSize) {
            decoded += String.fromCharCode(...inflated.subarray(index, index + chunkSize));
          }
          content = decoded;
        } catch {
          continue;
        }
      }

      const textBlocks = content.match(/BT[\s\S]*?ET/g) || [];
      for (const block of textBlocks) {
        const strings = block.match(/\((?:\\.|[^\\)])*\)|<([0-9A-Fa-f]+)>/g) || [];
        for (const item of strings) {
          if (item.startsWith('<')) {
            const hex = item.slice(1, -1);
            let decoded = '';
            for (let index = 0; index + 1 < hex.length; index += 2) {
              decoded += String.fromCharCode(parseInt(hex.slice(index, index + 2), 16));
            }
            pdfText += decoded;
          } else {
            pdfText += item.slice(1, -1)
              .replace(/\\([nrtbf])/g, (_, escaped) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[escaped])
              .replace(/\\([()\\])/g, '$1');
          }
          pdfText += ' ';
        }
        pdfText += '\n';
      }
    }
  } catch {
    throw new Error('Não foi possível extrair texto deste PDF. Ele pode estar protegido ou conter apenas imagens.');
  }

  const limited = limitText(pdfText);
  if (!limited.text) {
    throw new Error('Este PDF não tem texto extraível e pode ser escaneado ou conter apenas imagens. Faça OCR ou anexe um arquivo de texto.');
  }

  const pageMatches = Array.from(encoded.matchAll(/\/Type\s*\/Page\b/g));
  const pageCount = pageMatches.length > 0 ? pageMatches.length : 1;
  return {
    text: limited.text,
    pageCount,
    truncated: limited.truncated,
  };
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
