function isValidPhotoUri(uri) {
  if (typeof uri !== 'string' || !uri.trim()) return false;
  const value = uri.trim();
  if (/\s/.test(value)) return false;
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
    } catch {
      return false;
    }
  }

  return /^file:\/\/\/\S+$/i.test(value)
    || /^content:\/\/\S+$/i.test(value)
    || /^ph:\/\/\S+$/i.test(value)
    || /^data:image\/[a-z0-9.+-]+(?:;[^,]*)?,\S+$/i.test(value);
}

export function normalizeClientPhotos(photos, clientId = 'client') {
  if (!Array.isArray(photos)) return [];

  const ids = new Set();
  return photos.reduce((validPhotos, photo, index) => {
    if (!photo || typeof photo !== 'object' || Array.isArray(photo) || !isValidPhotoUri(photo.image)) {
      return validPhotos;
    }

    const image = photo.image.trim();
    const baseId = typeof photo.id === 'string' && photo.id.trim()
      ? photo.id.trim()
      : `${clientId}-photo-${index}`;
    let id = baseId;
    let suffix = 1;
    while (ids.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    ids.add(id);

    validPhotos.push(photo.id === id && photo.image === image ? photo : { ...photo, id, image });
    return validPhotos;
  }, []);
}

export { isValidPhotoUri };
