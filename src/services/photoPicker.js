import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';

const PHOTO_DIRECTORY = `${FileSystem.documentDirectory}salon-client-photos/`;
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'bmp']);

function safeFileStem(value) {
  const stem = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return stem || 'imagem';
}

function isManagedPhotoUri(uri) {
  return typeof uri === 'string'
    && uri.toLowerCase().startsWith(PHOTO_DIRECTORY.toLowerCase());
}

export async function renameClientPhotoFile(uri, title, photoId) {
  if (!isManagedPhotoUri(uri)) return { uri, previousUri: null };
  if (typeof title !== 'string' || !title.trim() || title.length > 100) {
    throw new Error('O nome da imagem deve ter entre 1 e 100 caracteres.');
  }
  if (typeof photoId !== 'string' || !photoId.trim()) {
    throw new Error('Não foi possível identificar a imagem para renomear.');
  }

  const extension = uri.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase();
  if (!extension || !IMAGE_EXTENSIONS.has(extension)) {
    throw new Error('A extensão desta imagem não é compatível com a renomeação.');
  }

  try {
    const sourceInfo = await FileSystem.getInfoAsync(uri);
    if (!sourceInfo.exists || sourceInfo.isDirectory) {
      throw new Error('O arquivo original não está disponível no aparelho.');
    }

    const safeId = safeFileStem(photoId).slice(-24);
    const baseName = `${safeFileStem(title.trim())}-${safeId}`;
    let destination = '';
    for (let suffix = 0; suffix < 100; suffix += 1) {
      const suffixText = suffix === 0 ? '' : `-${suffix}`;
      const candidate = `${PHOTO_DIRECTORY}${baseName}${suffixText}.${extension}`;
      if (candidate === uri) return { uri, previousUri: null };
      const candidateInfo = await FileSystem.getInfoAsync(candidate);
      if (!candidateInfo.exists) {
        destination = candidate;
        break;
      }
    }
    if (!destination) throw new Error('Não foi possível gerar um nome de arquivo exclusivo.');

    await FileSystem.moveAsync({ from: uri, to: destination });
    return { uri: destination, previousUri: uri };
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('arquivo original')
      || error.message.includes('extensão')
      || error.message.includes('nome de arquivo exclusivo')
    )) {
      throw error;
    }
    throw new Error('Não foi possível renomear o arquivo da imagem. O nome atual foi mantido.');
  }
}

export async function restoreClientPhotoFile(uri, previousUri) {
  if (!isManagedPhotoUri(uri) || !isManagedPhotoUri(previousUri)) {
    throw new Error('Não foi possível restaurar o caminho original da imagem.');
  }
  try {
    const [currentInfo, previousInfo] = await Promise.all([
      FileSystem.getInfoAsync(uri),
      FileSystem.getInfoAsync(previousUri),
    ]);
    if (!currentInfo.exists || currentInfo.isDirectory || previousInfo.exists) {
      throw new Error('Os arquivos não estão em um estado seguro para restauração.');
    }
    await FileSystem.moveAsync({ from: uri, to: previousUri });
  } catch {
    throw new Error('O salvamento falhou e não foi possível restaurar o arquivo antigo da imagem.');
  }
}

function getExtension(asset) {
  const fileNameParts = asset.fileName?.split('.');
  const fileExtension = fileNameParts && fileNameParts.length > 1 ? fileNameParts.pop() : undefined;
  const uriExtension = asset.uri.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i)?.[1];
  const extension = fileExtension || uriExtension || asset.mimeType?.split('/').pop() || 'jpg';
  return /^[a-z0-9]{2,5}$/i.test(extension) ? extension.toLowerCase() : 'jpg';
}

async function copyToAppStorage(asset) {
  try {
    const directory = await FileSystem.getInfoAsync(PHOTO_DIRECTORY);
    if (!directory.exists) {
      await FileSystem.makeDirectoryAsync(PHOTO_DIRECTORY, { intermediates: true });
    }

    const uniqueId = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
    const destination = `${PHOTO_DIRECTORY}${uniqueId}.${getExtension(asset)}`;
    await FileSystem.copyAsync({ from: asset.uri, to: destination });
    return destination;
  } catch {
    throw new Error('A foto foi selecionada, mas não foi possível salvá-la no aparelho. Verifique o espaço disponível e tente novamente.');
  }
}

async function selectPhotoAssets(source) {
  let permission;
  try {
    permission = source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  } catch {
    const target = source === 'camera' ? 'câmera' : 'galeria';
    throw new Error(`Não foi possível solicitar acesso à ${target}. Tente novamente ou escolha outra opção.`);
  }

  if (!permission.granted) {
    const target = source === 'camera' ? 'câmera' : 'galeria';
    const guidance = permission.canAskAgain
      ? 'Permita o acesso quando solicitado e tente novamente.'
      : 'Autorize o acesso nas configurações do aparelho e tente novamente.';
    throw new Error(`A permissão para acessar a ${target} não foi concedida. ${guidance}`);
  }

  let result;
  try {
    result = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
      : await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsMultipleSelection: true,
        selectionLimit: 20,
      });
  } catch {
    if (source === 'camera') {
      throw new Error('Não foi possível abrir a câmera neste dispositivo. Se estiver usando um emulador sem câmera ativa, escolha uma foto pela galeria.');
    }
    throw new Error('Não foi possível abrir a galeria. Verifique as permissões e tente novamente.');
  }

  if (result.canceled) return null;
  const assets = result.assets?.filter((asset) => typeof asset?.uri === 'string' && asset.uri.trim()) || [];
  if (!assets.length) {
    throw new Error('Não foi possível ler a foto selecionada. Escolha outra imagem e tente novamente.');
  }

  return assets;
}

export async function pickClientPhotos(source, clientName) {
  const assets = await selectPhotoAssets(source);
  if (!assets) return null;
  const date = new Date();
  const dateLabel = `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`;
  const albumId = `album-${date.getTime()}-${Math.round(Math.random() * 1_000_000)}`;
  return Promise.all(assets.map(async (asset, index) => {
    const image = await copyToAppStorage(asset);
    return {
      id: `photo-${date.getTime()}-${index}-${Math.round(Math.random() * 1_000_000)}`,
      image,
      title: `Registro - ${clientName} - ${dateLabel}`,
      service: '',
      date: date.toISOString(),
      albumId,
    };
  }));
}

export async function pickClientAvatar(source) {
  const assets = await selectPhotoAssets(source);
  const asset = assets?.[0];
  return asset ? copyToAppStorage(asset) : null;
}

async function getLocalPhotoUri(uri) {
  if (typeof uri !== 'string' || !uri.trim()) {
    throw new Error('O endereço da foto não é válido.');
  }
  if (uri.startsWith('file://')) {
    const file = await FileSystem.getInfoAsync(uri);
    if (!file.exists || file.isDirectory) throw new Error('O arquivo da foto não está mais disponível.');
    return uri;
  }
  if (!/^https?:\/\//i.test(uri)) {
    return copyToAppStorage({ uri });
  }

  try {
    const extension = uri.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i)?.[1] || 'jpg';
    const destination = `${FileSystem.cacheDirectory}salon-share-${Date.now()}.${extension}`;
    const download = await FileSystem.downloadAsync(uri, destination);
    return download.uri;
  } catch {
    throw new Error('Não foi possível preparar a foto para compartilhar. Verifique sua conexão e tente novamente.');
  }
}

export async function savePhotoToDevice(uri) {
  let permission;
  try {
    permission = await MediaLibrary.requestPermissionsAsync(true);
  } catch {
    throw new Error('Não foi possível solicitar acesso para salvar a foto no aparelho.');
  }
  if (!permission.granted) {
    const guidance = permission.canAskAgain
      ? 'Permita o acesso quando solicitado e tente novamente.'
      : 'Autorize o acesso à galeria nas configurações do aparelho.';
    throw new Error(`A permissão para salvar a foto não foi concedida. ${guidance}`);
  }

  const localUri = await getLocalPhotoUri(uri);
  try {
    await MediaLibrary.saveToLibraryAsync(localUri);
  } catch {
    throw new Error('Não foi possível salvar a foto na galeria do aparelho.');
  }
}

export async function sharePhotoFile(uri) {
  const available = await Sharing.isAvailableAsync();
  if (!available) throw new Error('O compartilhamento de fotos não está disponível neste aparelho.');
  const localUri = await getLocalPhotoUri(uri);
  try {
    await Sharing.shareAsync(localUri, { mimeType: 'image/*', dialogTitle: 'Compartilhar resultado' });
  } catch {
    throw new Error('Não foi possível abrir as opções de compartilhamento da foto.');
  }
}
