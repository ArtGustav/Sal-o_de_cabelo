import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

const PHOTO_DIRECTORY = `${FileSystem.documentDirectory}salon-client-photos/`;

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

export async function pickClientPhoto(source) {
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
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsMultipleSelection: false });
  } catch {
    if (source === 'camera') {
      throw new Error('Não foi possível abrir a câmera neste dispositivo. Se estiver usando um emulador sem câmera ativa, escolha uma foto pela galeria.');
    }
    throw new Error('Não foi possível abrir a galeria. Verifique as permissões e tente novamente.');
  }

  if (result.canceled) return null;
  const asset = result.assets?.[0];
  if (!asset?.uri) {
    throw new Error('Não foi possível ler a foto selecionada. Escolha outra imagem e tente novamente.');
  }

  const image = await copyToAppStorage(asset);
  const fileTitle = asset.fileName?.replace(/\.[^.]+$/, '').trim();
  return {
    id: `photo-${Date.now()}-${Math.round(Math.random() * 1_000_000)}`,
    image,
    title: fileTitle || 'Resultado da sessão',
    service: 'Sessão',
    date: new Date().toISOString(),
  };
}
